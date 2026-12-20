-- Génération des factures dues dans 15 jours.
-- Règle de date : paiement_date est prioritaire ; sinon activation_date sert
-- de date d'échéance. La date retenue doit être exactement dans 15 jours.
-- Les identifiants sont générés avec UUID() (MySQL 8+).

DROP PROCEDURE IF EXISTS generer_factures_clients;
DELIMITER $$
CREATE PROCEDURE generer_factures_clients()
BEGIN
    DECLARE v_done BOOLEAN DEFAULT FALSE;
    DECLARE v_client_id VARCHAR(64);
    DECLARE v_locked_client_id VARCHAR(64);
    DECLARE v_offer_id INT;
    DECLARE v_due_date DATE;
    DECLARE v_invoice_id VARCHAR(64);
    DECLARE v_invoice_number VARCHAR(64);
    DECLARE v_subtotal DECIMAL(10,2);
    DECLARE v_tax_rate DECIMAL(5,2) DEFAULT 20.00;
    DECLARE v_tax_amount DECIMAL(10,4);
    DECLARE v_amount DECIMAL(10,2);
    DECLARE v_discount_total DECIMAL(10,2);
    DECLARE v_line_count INT DEFAULT 0;

    DECLARE cur_clients CURSOR FOR
        SELECT c.id, c.offer_id, COALESCE(c.paiement_date, c.activation_date)
        FROM clients AS c
        INNER JOIN client_statuses AS cs ON cs.id = c.status_id
        WHERE cs.status = 'actif'
          AND COALESCE(c.paiement_date, c.activation_date) = DATE_ADD(CURDATE(), INTERVAL 15 DAY);

    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = TRUE;

    OPEN cur_clients;
    client_loop: LOOP
        FETCH cur_clients INTO v_client_id, v_offer_id, v_due_date;
        IF v_done THEN
            LEAVE client_loop;
        END IF;

        START TRANSACTION;

        -- Bloque le client le temps de vérifier le doublon et de consommer
        -- les gestes, avoirs et remises, afin d'éviter une double génération.
        SELECT c.id INTO v_locked_client_id
        FROM clients AS c
        WHERE c.id = v_client_id
        FOR UPDATE;

        IF NOT EXISTS (
            SELECT 1
            FROM invoices AS i
            WHERE i.client_id = v_client_id
              AND i.date >= DATE_SUB(CURDATE(), INTERVAL 15 DAY)
              AND i.date <= CURDATE()
        ) THEN
            SET v_invoice_id = UUID();
            SET v_invoice_number = CONCAT('FAC-', DATE_FORMAT(CURDATE(), '%Y%m%d'), '-', REPLACE(UUID(), '-', ''));
            SET v_subtotal = 0.00;
            SET v_discount_total = 0.00;
            SET v_line_count = 0;

            -- Offre principale.
            INSERT INTO invoice_items (id, invoice_id, description, quantity, unit_price, total_price)
            SELECT UUID(), v_invoice_id, CONCAT('Offre : ', o.name), 1, o.price, o.price
            FROM offers AS o
            WHERE o.id = v_offer_id;
            SET v_line_count = v_line_count + ROW_COUNT();

            -- Options du client.
            INSERT INTO invoice_items (id, invoice_id, description, quantity, unit_price, total_price)
            SELECT UUID(), v_invoice_id, CONCAT('Option : ', oo.name), 1, oo.price, oo.price
            FROM client_offer_options AS coo
            INNER JOIN offer_options AS oo ON oo.id = coo.option_id
            WHERE coo.client_id = v_client_id;
            SET v_line_count = v_line_count + ROW_COUNT();

            -- Remises validées encore utilisables (validity >= 1).
            INSERT INTO invoice_items (id, invoice_id, description, quantity, unit_price, total_price)
            SELECT UUID(), v_invoice_id,
                   CONCAT('Remise : ', ds.label,
                          CASE WHEN d.reason IS NULL OR d.reason = '' THEN '' ELSE CONCAT(' — ', d.reason) END),
                   1, -ds.default_amount, -ds.default_amount
            FROM discounts AS d
            INNER JOIN discount_stock AS ds ON ds.id = d.discount_id
            WHERE d.client_id = v_client_id
              AND d.validation_status = 'Oui'
              AND d.validity >= 1;
            SET v_line_count = v_line_count + ROW_COUNT();

            -- Gestes commerciaux validés à facturer.
            INSERT INTO invoice_items (id, invoice_id, description, quantity, unit_price, total_price)
            SELECT UUID(), v_invoice_id, CONCAT('Geste commercial : ', cg.reason), 1,
                   -COALESCE(cg.amount, 0.00), -COALESCE(cg.amount, 0.00)
            FROM commercial_gestures AS cg
            WHERE cg.client_id = v_client_id
              AND cg.validation_status = 'Oui'
              AND cg.not_invoiced = 1;
            SET v_line_count = v_line_count + ROW_COUNT();

            -- Avoirs validés à appliquer.
            INSERT INTO invoice_items (id, invoice_id, description, quantity, unit_price, total_price)
            SELECT UUID(), v_invoice_id, CONCAT('Avoir : ', cn.reason), 1, -cn.amount, -cn.amount
            FROM credit_notes AS cn
            WHERE cn.client_id = v_client_id
              AND cn.validation_status = 'Oui'
              AND cn.not_invoiced = 1;
            SET v_line_count = v_line_count + ROW_COUNT();

            -- Ne crée pas de facture vide si l'offre n'a pas été trouvée.
            IF v_line_count > 0 THEN
                SELECT GREATEST(COALESCE(SUM(ii.total_price), 0.00), 0.00)
                  INTO v_subtotal
                FROM invoice_items AS ii
                WHERE ii.invoice_id = v_invoice_id;

                SELECT COALESCE(-SUM(ii.total_price), 0.00)
                  INTO v_discount_total
                FROM invoice_items AS ii
                WHERE ii.invoice_id = v_invoice_id
                  AND ii.total_price < 0;

                SET v_tax_amount = ROUND(v_subtotal * v_tax_rate / 100, 4);
                SET v_amount = ROUND(v_subtotal + v_tax_amount, 2);

                INSERT INTO invoices (
                    id, client_id, invoice_number, amount, date, due_date,
                    status, subtotal, tax_rate, tax_amount, discount, notes
                ) VALUES (
                    v_invoice_id, v_client_id, v_invoice_number, v_amount,
                    CURDATE(), v_due_date, 'en attente', v_subtotal,
                    v_tax_rate, v_tax_amount, v_discount_total,
                    'Facture générée automatiquement ; montants des lignes hors taxes.'
                );

                -- Consommation des avantages après insertion de la facture.
                UPDATE commercial_gestures
                SET not_invoiced = 0
                WHERE client_id = v_client_id
                  AND validation_status = 'Oui'
                  AND not_invoiced = 1;

                UPDATE credit_notes
                SET not_invoiced = 0
                WHERE client_id = v_client_id
                  AND validation_status = 'Oui'
                  AND not_invoiced = 1;

                UPDATE discounts
                SET validity = validity - 1
                WHERE client_id = v_client_id
                  AND validation_status = 'Oui'
                  AND validity >= 1;
            ELSE
                -- Aucune ligne exploitable : aucune facture à conserver.
                DELETE FROM invoice_items WHERE invoice_id = v_invoice_id;
            END IF;
        END IF;

        COMMIT;
    END LOOP;
    CLOSE cur_clients;
END$$
DELIMITER ;

-- Exécution : CALL generer_factures_clients();
