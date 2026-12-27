const { Model, DataTypes, Sequelize } = require('sequelize');
const getenv = require('getenv');

const sequelize = new Sequelize(
    getenv('database'),
    getenv('user'),
    getenv('password'),
    {
        host: getenv('host'),
        dialect: 'mysql',
        dialectOptions: {
            allowPublicKeyRetrieval: true
        }
    }
);

const commonOptions = {
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    underscored: true
};

    class Agent extends Model {}
    Agent.init({
        id: { type: DataTypes.STRING(64), primaryKey: true },
        name: { type: DataTypes.STRING(150), allowNull: false },
        email: { type: DataTypes.STRING(190), allowNull: false, unique: true },
        phone: { type: DataTypes.STRING(40), allowNull: false },
        role: { type: DataTypes.STRING(100), allowNull: false },
        avatar: { type: DataTypes.STRING(500), allowNull: false }
    }, { sequelize, ...commonOptions, tableName: 'agents' });


 // Cette tables contiendra les élements de status des clients, comme actif, inactif, suspendu, en cours, etc.lors d'une modifications de stautus, on ne va pas modifier mais on va ajouter un autre avc le nouveau status, qui va être référencier via l'id vers la table clients, pour garder l'historique des status des clients.       
    class ClientStatus extends Model {}
    ClientStatus.init({
        id: { type: DataTypes.INTEGER, primaryKey: true },
        status: {
            type: DataTypes.ENUM('actif', 'inactif', 'suspendu', 'en cours'),
            allowNull: false,
            unique: true
        },
        explanation: { type: DataTypes.STRING(255), allowNull: false, defaultValue: '' }
    }, { sequelize, ...commonOptions, tableName: 'client_statuses' });

    class Offer extends Model {}
    Offer.init({
        id: { type: DataTypes.INTEGER, primaryKey: true },
        name: { type: DataTypes.STRING(150), allowNull: false, unique: true },
        price: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
        engagement: { type: DataTypes.STRING(100), allowNull: false }
    }, { sequelize, ...commonOptions, tableName: 'offers' });



    class Client extends Model {}
    Client.init({
        id: { type: DataTypes.STRING(64), primaryKey: true },
        client_number: { type: DataTypes.STRING(50), allowNull: false, unique: true },
        first_name: { type: DataTypes.STRING(100), allowNull: false },
        last_name: { type: DataTypes.STRING(100), allowNull: false },
        email: { type: DataTypes.STRING(190), allowNull: false },
        phone: { type: DataTypes.STRING(40), allowNull: false },
        address: { type: DataTypes.STRING(255), allowNull: false },
        city: { type: DataTypes.STRING(120), allowNull: false },
        postal_code: { type: DataTypes.STRING(20), allowNull: false },
        department: { type: DataTypes.STRING(20), allowNull: false },
        status_id: { type: DataTypes.INTEGER, allowNull: false },
        contract_type: { type: DataTypes.STRING(100), allowNull: false },
        activation_date: { type: DataTypes.DATEONLY, allowNull: false },
        offer_id: { type: DataTypes.INTEGER, allowNull: false },
        paiement_date: { type: DataTypes.DATEONLY, allowNull: true }
    }, { sequelize, ...commonOptions, tableName: 'clients' });

    class OfferOption extends Model {}
    OfferOption.init({
        id: { type: DataTypes.STRING(64), primaryKey: true },
        name: { type: DataTypes.STRING(150), allowNull: false },
        category: {
            type: DataTypes.ENUM('serie', 'divertissement', 'securite', 'fonctionnalite-base'),
            allowNull: false
        },
        price: { type: DataTypes.DECIMAL(10, 2), allowNull: false }
    }, { sequelize, ...commonOptions, tableName: 'offer_options' });

    class ClientOfferOption extends Model {}
    ClientOfferOption.init({
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        client_id: { type: DataTypes.STRING(64), allowNull: false },
        option_id: { type: DataTypes.STRING(64), allowNull: false }
    }, { sequelize, ...commonOptions, tableName: 'client_offer_options' });

    class EquipmentStock extends Model {}
    EquipmentStock.init({
        id: { type: DataTypes.INTEGER, primaryKey: true },
        name: { type: DataTypes.STRING(150), allowNull: false }
    }, {
        sequelize,
        ...commonOptions,
        createdAt: 'created',
        tableName: 'equipment_stock'
    });

    class Equipment extends Model {}
    Equipment.init({
        id: { type: DataTypes.STRING(64), primaryKey: true },
        client_id: { type: DataTypes.STRING(64), allowNull: false },
        equipment_stock_id: { type: DataTypes.INTEGER, allowNull: false },
        serial_number: { type: DataTypes.BIGINT, allowNull: false, unique: true }
    }, { sequelize, ...commonOptions, tableName: 'equipments' });

    class Invoice extends Model {}
    Invoice.init({
        id: { type: DataTypes.STRING(64), primaryKey: true },
        client_id: { type: DataTypes.STRING(64), allowNull: false },
        invoice_number: { type: DataTypes.STRING(64), allowNull: false, unique: true },
        amount: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
        date: { type: DataTypes.DATEONLY, allowNull: false },
        due_date: { type: DataTypes.DATEONLY, allowNull: false },
        status: {
            type: DataTypes.ENUM('payée', 'en attente', 'en retard'),
            allowNull: false,
            defaultValue: 'en attente'
        },
        subtotal: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
        tax_rate: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 20.00 },
        tax_amount: { type: DataTypes.DECIMAL(10, 4), allowNull: false },
        discount: { type: DataTypes.DECIMAL(10, 2), allowNull: true },
        notes: { type: DataTypes.TEXT, allowNull: true },
        payment_method: { type: DataTypes.STRING(100), allowNull: true },
        payment_date: { type: DataTypes.DATEONLY, allowNull: true }
    }, { sequelize, ...commonOptions, tableName: 'invoices' });

    class InvoiceItem extends Model {}
    InvoiceItem.init({
        id: { type: DataTypes.STRING(64), primaryKey: true },
        invoice_id: { type: DataTypes.STRING(64), allowNull: false },
        description: { type: DataTypes.STRING(255), allowNull: false },
        quantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
        unit_price: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
        total_price: { type: DataTypes.DECIMAL(10, 2), allowNull: false }
    }, { sequelize, ...commonOptions, tableName: 'invoice_items' });

    class DiscountStock extends Model {}
    DiscountStock.init({
        id: { type: DataTypes.STRING(64), primaryKey: true },
        label: { type: DataTypes.STRING(200), allowNull: false },
        default_amount: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
        default_validity: { type: DataTypes.INTEGER, allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: true },
        is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }
    }, { sequelize, ...commonOptions, tableName: 'discount_stock' });

    class Discount extends Model {}
    Discount.init({
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        client_id: { type: DataTypes.STRING(64), allowNull: false },
        discount_id: { type: DataTypes.STRING(64), allowNull: false },
        validity: { type: DataTypes.INTEGER, allowNull: false },
        reason: { type: DataTypes.TEXT, allowNull: true },
        agent_id: { type: DataTypes.STRING(64), allowNull: false },
        validation_status: {
            type: DataTypes.ENUM('En attente de validation', 'Oui', 'Non'),
            allowNull: false,
            defaultValue: 'En attente de validation'
        }
    }, { sequelize, ...commonOptions, tableName: 'discounts' });

    class CommercialGesture extends Model {}
    CommercialGesture.init({
        id: { type: DataTypes.STRING(64), primaryKey: true },
        client_id: { type: DataTypes.STRING(64), allowNull: false },
        gesture_type: {
            type: DataTypes.ENUM(
                'reduction', 'avoir', 'mois-offert', 'remise-ponctuelle',
                'equipement-gratuit', 'upgrade', 'frais-annules', 'autre'
            ),
            allowNull: false
        },
        amount: { type: DataTypes.DECIMAL(10, 2), allowNull: true },
        reason: { type: DataTypes.STRING(255), allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: true },
        date_ajout: { type: DataTypes.DATEONLY, allowNull: false },
        agent_id: { type: DataTypes.STRING(64), allowNull: false },
        validation_status: {
            type: DataTypes.ENUM('En attente de validation', 'Oui', 'Non'),
            allowNull: false,
            defaultValue: 'En attente de validation'
        },
        not_invoiced: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }
    }, { sequelize, ...commonOptions, tableName: 'commercial_gestures' });

    class CreditNote extends Model {}
    CreditNote.init({
        id: { type: DataTypes.STRING(64), primaryKey: true },
        client_id: { type: DataTypes.STRING(64), allowNull: false },
        amount: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
        reason: { type: DataTypes.STRING(255), allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: true },
        date_ajout: { type: DataTypes.DATEONLY, allowNull: false },
        agent_id: { type: DataTypes.STRING(64), allowNull: false },
        validation_status: {
            type: DataTypes.ENUM('En attente de validation', 'Oui', 'Non'),
            allowNull: false,
            defaultValue: 'En attente de validation'
        },
        not_invoiced: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }
    }, { sequelize, ...commonOptions, tableName: 'credit_notes' });

    class ActivationStepOption extends Model {}
    ActivationStepOption.init({
        id: { type: DataTypes.INTEGER, primaryKey: true },
        step_order: { type: DataTypes.INTEGER, allowNull: false, unique: true },
        label: { type: DataTypes.STRING(150), allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: false }
    }, { sequelize, ...commonOptions, tableName: 'activation_step_option' });

    class Activation extends Model {}
    Activation.init({
        id: { type: DataTypes.STRING(64), primaryKey: true },
        client_id: { type: DataTypes.STRING(64), allowNull: false },
        service_type: { type: DataTypes.STRING(100), allowNull: false },
        request_date: { type: DataTypes.DATEONLY, allowNull: false },
        status: {
            type: DataTypes.ENUM('planifiée', 'en cours', 'terminée', 'annulée', 'KO'),
            allowNull: false,
            defaultValue: 'planifiée'
        },
        activation_step_option_id: { type: DataTypes.INTEGER, allowNull: true },
    }, { sequelize, ...commonOptions, tableName: 'activations' });

    class ActivationLog extends Model {}
    ActivationLog.init({
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        activation_id: { type: DataTypes.STRING(64), allowNull: false },
        status: { type: DataTypes.ENUM('OK', 'KO'), allowNull: false },
        commentary: { type: DataTypes.STRING(250), allowNull: true },
        created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW }
    }, { sequelize, timestamps: false, tableName: 'activation_logs' });

    class Moving extends Model {}
    Moving.init({
        id: { type: DataTypes.STRING(64), primaryKey: true },
        client_id: { type: DataTypes.STRING(64), allowNull: false },
        moving_date: { type: DataTypes.DATEONLY, allowNull: false },
        old_address: { type: DataTypes.STRING(255), allowNull: false },
        old_city: { type: DataTypes.STRING(120), allowNull: false },
        old_postal_code: { type: DataTypes.STRING(20), allowNull: false },
        new_address: { type: DataTypes.STRING(255), allowNull: false },
        new_city: { type: DataTypes.STRING(120), allowNull: false },
        new_postal_code: { type: DataTypes.STRING(20), allowNull: false },
        status: {
            type: DataTypes.ENUM('planifié', 'en cours', 'terminé', 'annulé'),
            allowNull: false,
            defaultValue: 'planifié'
        },
        notes: { type: DataTypes.TEXT, allowNull: true },
        current_step_option_id: { type: DataTypes.INTEGER, allowNull: true }
    }, { sequelize, ...commonOptions, tableName: 'movings' });

    class MovingLog extends Model {}
    MovingLog.init({
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        moving_id: { type: DataTypes.STRING(64), allowNull: false },
        status: { type: DataTypes.ENUM('OK', 'KO'), allowNull: false },
        commentary: { type: DataTypes.STRING(250), allowNull: true },
        created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW }
    }, { sequelize, timestamps: false, tableName: 'moving_logs' });

    class MovingStepOption extends Model {}
    MovingStepOption.init({
        id: { type: DataTypes.INTEGER, primaryKey: true },
        step_order: { type: DataTypes.INTEGER, allowNull: false, unique: true },
        label: { type: DataTypes.STRING(150), allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: false }
    }, { sequelize, ...commonOptions, tableName: 'moving_step_option' });

    class MovingStepProgress extends Model {}
    MovingStepProgress.init({
        id: { type: DataTypes.STRING(64), primaryKey: true },
        moving_id: { type: DataTypes.STRING(64), allowNull: false },
        step_option_id: { type: DataTypes.INTEGER, allowNull: false },
        status: {
            type: DataTypes.ENUM('done', 'in_progress', 'pending', 'failed'),
            allowNull: false,
            defaultValue: 'pending'
        },
        comment: { type: DataTypes.TEXT, allowNull: true },
        started_at: { type: DataTypes.DATE, allowNull: true },
        completed_at: { type: DataTypes.DATE, allowNull: true },
        updated_by: { type: DataTypes.STRING(64), allowNull: true },
        updated_at: { type: DataTypes.DATE, allowNull: false }
    }, {
        sequelize,
        timestamps: false,
        tableName: 'moving_step_progress',
        indexes: [
            { name: 'uq_moving_step_progress', unique: true, fields: ['moving_id', 'step_option_id'] },
            { name: 'idx_msp_status', fields: ['status'] }
        ]
    });



    class Termination extends Model {}
    Termination.init({
        id: { type: DataTypes.STRING(64), primaryKey: true },
        client_id: { type: DataTypes.STRING(64), allowNull: false },
        request_date: { type: DataTypes.DATEONLY, allowNull: false },
        termination_date: { type: DataTypes.DATEONLY, allowNull: false },
        termination_step_option_id: { type: DataTypes.INTEGER, allowNull: true },
        reason: { type: DataTypes.STRING(255), allowNull: false },
        return_equipment: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
        status: {
            type: DataTypes.ENUM('en cours', 'terminée', 'annulée'),
            allowNull: false,
            defaultValue: 'en cours'
        },
        comments: { type: DataTypes.TEXT, allowNull: true }
    }, { sequelize, ...commonOptions, tableName: 'terminations' });

    class TerminationLog extends Model {}
    TerminationLog.init({
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        termination_id: { type: DataTypes.STRING(64), allowNull: false },
        status: { type: DataTypes.ENUM('OK', 'KO'), allowNull: false },
        commentary: { type: DataTypes.STRING(250), allowNull: true },
        created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW }
    }, { sequelize, timestamps: false, tableName: 'termination_logs' });

//Pour determiner le status de la résiliation, il faut répérer les status id de la résulisation_step avec les étapes d'avant en les notant en succès et le dernier en en cours

    class TerminationStepOption extends Model {}
    TerminationStepOption.init({
        id: { type: DataTypes.INTEGER, primaryKey: true },
        step_order: { type: DataTypes.INTEGER, allowNull: false, unique: true },
        label: { type: DataTypes.STRING(150), allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: false },
    }, { sequelize, ...commonOptions, tableName: 'termination_step_option' });

    class Message extends Model {}
    Message.init({
        id: { type: DataTypes.STRING(64), primaryKey: true },
        client_id: { type: DataTypes.STRING(64), allowNull: false },
        agent_id: { type: DataTypes.STRING(64), allowNull: false },
        content: { type: DataTypes.TEXT, allowNull: false },
        timestamp: { type: DataTypes.DATE, allowNull: false },
        sender: { type: DataTypes.ENUM('agent', 'client'), allowNull: false }
    }, { sequelize, ...commonOptions, tableName: 'messages' });

    ClientStatus.hasMany(Client, { foreignKey: 'status_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Client.belongsTo(ClientStatus, { foreignKey: 'status_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Offer.hasMany(Client, { foreignKey: 'offer_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Client.belongsTo(Offer, { foreignKey: 'offer_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Client.hasMany(ClientOfferOption, { foreignKey: 'client_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    ClientOfferOption.belongsTo(Client, { foreignKey: 'client_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    OfferOption.hasMany(ClientOfferOption, { foreignKey: 'option_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    ClientOfferOption.belongsTo(OfferOption, { foreignKey: 'option_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Client.hasMany(Equipment, { foreignKey: 'client_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Equipment.belongsTo(Client, { foreignKey: 'client_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    EquipmentStock.hasMany(Equipment, { foreignKey: 'equipment_stock_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Equipment.belongsTo(EquipmentStock, { foreignKey: 'equipment_stock_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Client.hasMany(Invoice, { foreignKey: 'client_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Invoice.belongsTo(Client, { foreignKey: 'client_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Invoice.hasMany(InvoiceItem, { foreignKey: 'invoice_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    InvoiceItem.belongsTo(Invoice, { foreignKey: 'invoice_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    DiscountStock.hasMany(Discount, { foreignKey: 'discount_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Discount.belongsTo(DiscountStock, { foreignKey: 'discount_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Client.hasMany(Discount, { foreignKey: 'client_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Discount.belongsTo(Client, { foreignKey: 'client_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Agent.hasMany(Discount, { foreignKey: 'agent_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Discount.belongsTo(Agent, { foreignKey: 'agent_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Client.hasMany(CommercialGesture, { foreignKey: 'client_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    CommercialGesture.belongsTo(Client, { foreignKey: 'client_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Agent.hasMany(CommercialGesture, { foreignKey: 'agent_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    CommercialGesture.belongsTo(Agent, { foreignKey: 'agent_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Client.hasMany(CreditNote, { foreignKey: 'client_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    CreditNote.belongsTo(Client, { foreignKey: 'client_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Agent.hasMany(CreditNote, { foreignKey: 'agent_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    CreditNote.belongsTo(Agent, { foreignKey: 'agent_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    ActivationStepOption.hasMany(Activation, { foreignKey: 'activation_step_option_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Activation.belongsTo(ActivationStepOption, { foreignKey: 'activation_step_option_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Client.hasMany(Activation, { foreignKey: 'client_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Activation.belongsTo(Client, { foreignKey: 'client_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Activation.hasMany(ActivationLog, { foreignKey: 'activation_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    ActivationLog.belongsTo(Activation, { foreignKey: 'activation_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Client.hasMany(Moving, { foreignKey: 'client_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Moving.belongsTo(Client, { foreignKey: 'client_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Moving.hasMany(MovingLog, { foreignKey: 'moving_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    MovingLog.belongsTo(Moving, { foreignKey: 'moving_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    MovingStepOption.hasMany(Moving, { foreignKey: 'current_step_option_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Moving.belongsTo(MovingStepOption, { foreignKey: 'current_step_option_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Moving.hasMany(MovingStepProgress, { foreignKey: 'moving_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    MovingStepProgress.belongsTo(Moving, { foreignKey: 'moving_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    MovingStepOption.hasMany(MovingStepProgress, { foreignKey: 'step_option_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    MovingStepProgress.belongsTo(MovingStepOption, { foreignKey: 'step_option_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Agent.hasMany(MovingStepProgress, { foreignKey: 'updated_by', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    MovingStepProgress.belongsTo(Agent, { foreignKey: 'updated_by', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Client.hasMany(Termination, { foreignKey: 'client_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Termination.belongsTo(Client, { foreignKey: 'client_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Termination.hasMany(TerminationLog, { foreignKey: 'termination_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    TerminationLog.belongsTo(Termination, { foreignKey: 'termination_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    TerminationStepOption.hasMany(Termination, { foreignKey: 'termination_step_option_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Termination.belongsTo(TerminationStepOption, { foreignKey: 'termination_step_option_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Client.hasMany(Message, { foreignKey: 'client_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Message.belongsTo(Client, { foreignKey: 'client_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Agent.hasMany(Message, { foreignKey: 'agent_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });
    Message.belongsTo(Agent, { foreignKey: 'agent_id', onDelete: 'RESTRICT', onUpdate: 'CASCADE' });

module.exports = {
        sequelize,
        Agent,
        ClientStatus,
        Offer,
        Client,
        OfferOption,
        ClientOfferOption,
        EquipmentStock,
        Equipment,
        Invoice,
        InvoiceItem,
        DiscountStock,
        Discount,
        CommercialGesture,
        CreditNote,
        ActivationStepOption,
        Activation,
        ActivationLog,
        Moving,
        MovingLog,
        MovingStepOption,
        MovingStepProgress,
        Termination,
        TerminationLog,
        TerminationStepOption,
        Message
    };


//il faut noter la différence entre discount et credit note. Le discount est une réduction appliquée sur une facture, tandis que le credit note est un document émis pour corriger une erreur ou accorder un remboursement à un client. C'est techniquement la même chise mais pour des raisons différentes, il faut faire attention.
