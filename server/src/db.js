const mongoose = require('mongoose');

// CRITICAL: fail fast, don't hang when MongoDB is not running locally
mongoose.set('bufferCommands', false);

const conexao = async (uri) => {
    const targetUri = uri || process.env.MONGODB_URI;
    if (!targetUri) {
        console.warn("MONGODB_URI nao configurada — operando em modo offline.");
        return false;
    }

    if (mongoose.connection.readyState === 1) {
        return true;
    }

    if (!global.__mongooseConnPromise) {
        console.log("Iniciando conexao com o banco...");
        global.__mongooseConnPromise = mongoose
            .connect(targetUri, {
                serverSelectionTimeoutMS: 5000,
                connectTimeoutMS: 5000,
                maxPoolSize: 10
            })
            .then(() => {
                console.log("Conexao com o MongoDB estabelecida");
                return true;
            })
            .catch((err) => {
                console.warn("MongoDB nao conectado — algumas funcionalidades de persistencia nao estarao disponiveis:", err.message);
                global.__mongooseConnPromise = null;
                return false;
            });
    }

    return global.__mongooseConnPromise;
};

module.exports = conexao;