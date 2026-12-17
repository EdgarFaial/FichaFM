const mongoose = require('mongoose');

const progressionSchema = new mongoose.Schema({
    level: {
        type: Number,
        default: 1,
        min: 1,
        max: 20
    },
    grade: {
        type: String,
        default: 'Quarto Grau'
    },
    experience: {
        type: Number,
        default: 0,
        min: 0
    },
    trainingBonus: {
        type: Number,
        default: 2,
        min: 2,
        max: 6
    }
}, { _id: false, id: false });

const fichaSchema = new mongoose.Schema({
    id: {
        type: String,
        required: false
    },
    progression: {
        type: progressionSchema,
        default: () => ({ level: 1, grade: 'Quarto Grau', experience: 0, trainingBonus: 2 })
    }
}, { _id: false, id: false, strict: false });

const schema = new mongoose.Schema({
    password: {
        type: String,
        required: true
    },
    email: {
        type: String,
        required: true,
        unique: true
    },
    fichas: [fichaSchema]
}, { id: true, timestamps: true });

const entity = mongoose.models.User || mongoose.model("User", schema);

module.exports = entity;