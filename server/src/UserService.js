const mongoose = require('mongoose');
const { randomUUID } = require('crypto');
const User = require('./user');
const {
    MAX_XP,
    sanitizeXp,
    evaluateProgression,
    normalizeProgression
} = require('./experienceTable');

function toPlainFicha(ficha) {
    if (!ficha || typeof ficha !== 'object') return ficha;
    return typeof ficha.toObject === 'function' ? ficha.toObject() : { ...ficha };
}

function stripUnsafeKeys(obj) {
    const clean = {};
    for (const [key, val] of Object.entries(obj || {})) {
        if (key === '__proto__' || key === 'constructor' || key === 'prototype' || key.startsWith('$')) continue;
        clean[key] = val;
    }
    return clean;
}

function withNormalizedProgression(ficha, previousProgression = null) {
    const plain = toPlainFicha(ficha);
    if (!plain) return plain;
    return {
        ...plain,
        progression: normalizeProgression(plain.progression, previousProgression)
    };
}

// In-memory store used automatically when MongoDB is offline
const memoryUsersById = new Map();
const memoryUserIdByEmail = new Map();

function isDbConnected() {
    return mongoose.connection.readyState === 1;
}

function shouldUseMemoryStore(userId) {
    return !isDbConnected() || userId === 'demo-user';
}

function isValidMongoId(id) {
    return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);
}

function getOrCreateMemoryUser(userId, email = 'usuario@local') {
    let user = memoryUsersById.get(userId);
    if (!user) {
        user = {
            _id: userId,
            email,
            password: '',
            fichas: []
        };
        memoryUsersById.set(userId, user);
        if (email) {
            memoryUserIdByEmail.set(email, userId);
        }
    }
    return user;
}

class userService {
    constructor(BcriptService) {
        this.BcriptService = BcriptService;
    }

    async login(password, email) {
        if (!isDbConnected()) {
            const userId = memoryUserIdByEmail.get(email);
            const user = userId ? memoryUsersById.get(userId) : null;
            if (!user) throw new Error("Usuário ou senha inválidos");

            const isMatch = this.BcriptService.isEqual(password, user.password);
            if (!isMatch) {
                throw new Error("Usuário ou senha inválidos");
            }
            return user;
        }

        const user = await User.findOne({ email: email });
        if (!user) throw new Error("Usuário ou senha inválidos");

        const isMatch = this.BcriptService.isEqual(password, user.password);
        if (!isMatch) {
            throw new Error("Usuário ou senha inválidos");
        }
        return user;
    }

    async save(userData) {
        const { email, password } = userData;

        if (!isDbConnected()) {
            if (memoryUserIdByEmail.has(email)) {
                throw new Error("Email já cadastrado");
            }
            const hashedPassword = this.BcriptService.criptografar(password);
            const _id = randomUUID();
            const user = {
                _id,
                email,
                password: hashedPassword,
                fichas: []
            };
            memoryUsersById.set(_id, user);
            memoryUserIdByEmail.set(email, _id);
            return user;
        }

        // Check if user already exists
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            throw new Error("Email já cadastrado");
        }

        const hashedPassword = this.BcriptService.criptografar(password);
        const user = new User({
            email,
            password: hashedPassword
        });

        return await user.save();
    }

    async ensureOAuthUser(userId, email) {
        if (!isDbConnected()) {
            const existingId = memoryUserIdByEmail.get(email);
            if (existingId) return memoryUsersById.get(existingId);
            return getOrCreateMemoryUser(userId, email);
        }
        let user = await User.findOne({ email });
        if (!user) {
            user = new User({
                email,
                password: this.BcriptService.criptografar(randomUUID()),
                fichas: []
            });
            await user.save();
        }
        return user;
    }

    async getById(id) {
        if (shouldUseMemoryStore(id)) {
            return memoryUsersById.get(id) || null;
        }
        if (!isValidMongoId(id)) return null;
        return await User.findOne({ _id: id });
    }

    /** Retorna todas as fichas do usuário */
    async listarFichas(userId) {
        if (shouldUseMemoryStore(userId)) {
            const user = getOrCreateMemoryUser(userId);
            return (user.fichas || []).map(f => withNormalizedProgression(f));
        }
        if (!isValidMongoId(userId)) return [];
        const user = await User.findById(userId).lean();
        if (!user) throw new Error("Usuário não encontrado");
        return (user.fichas || []).map(f => withNormalizedProgression(f));
    }

    /** Busca uma ficha específica pelo id */
    async buscarFicha(userId, fichaId) {
        if (shouldUseMemoryStore(userId)) {
            const user = memoryUsersById.get(userId);
            if (!user) return null;
            const found = (user.fichas || []).find(f => f.id === fichaId) || null;
            return found ? withNormalizedProgression(found) : null;
        }
        if (!isValidMongoId(userId)) return null;
        const user = await User.findById(userId).lean();
        if (!user) return null;
        const found = (user.fichas || []).find(f => f.id === fichaId) || null;
        return found ? withNormalizedProgression(found) : null;
    }

    /** Adiciona uma nova ficha */
    async adicionarFicha(userId, ficha) {
        const normalizada = withNormalizedProgression(stripUnsafeKeys(ficha));
        if (shouldUseMemoryStore(userId)) {
            const user = getOrCreateMemoryUser(userId);
            user.fichas.push(normalizada);
            return normalizada;
        }
        if (!isValidMongoId(userId)) throw new Error("Usuário inválido");
        const user = await User.findByIdAndUpdate(
            userId,
            { $push: { fichas: normalizada } },
            { new: true }
        );
        if (!user) throw new Error("Usuário não encontrado");
        return normalizada;
    }

    /** Atualiza uma ficha, preservando id/userId/createdAt */
    async atualizarFicha(userId, fichaId, dados) {
        const safeDados = stripUnsafeKeys(dados);
        if (shouldUseMemoryStore(userId)) {
            const user = memoryUsersById.get(userId);
            if (!user) return null;
            const idx = (user.fichas || []).findIndex(f => f.id === fichaId);
            if (idx === -1) return null;

            const atual = toPlainFicha(user.fichas[idx]);
            const mergedProgression = safeDados.progression !== undefined
                ? { ...(atual.progression || {}), ...stripUnsafeKeys(safeDados.progression) }
                : atual.progression;
            const atualizada = {
                ...atual,
                ...safeDados,
                progression: normalizeProgression(mergedProgression, atual.progression),
                id: fichaId,
                userId: atual.userId,
                createdAt: atual.createdAt,
                updatedAt: new Date().toISOString()
            };
            user.fichas[idx] = atualizada;
            return atualizada;
        }

        if (!isValidMongoId(userId)) return null;
        const user = await User.findById(userId);
        if (!user) return null;

        const idx = (user.fichas || []).findIndex(f => f.id === fichaId);
        if (idx === -1) return null;

        const atual = toPlainFicha(user.fichas[idx]);
        const mergedProgression = safeDados.progression !== undefined
            ? { ...(atual.progression || {}), ...stripUnsafeKeys(safeDados.progression) }
            : atual.progression;
        const atualizada = {
            ...atual,
            ...safeDados,
            progression: normalizeProgression(mergedProgression, atual.progression),
            id: fichaId,                 // id imutável
            userId: atual.userId,        // dono imutável
            createdAt: atual.createdAt,  // criação imutável
            updatedAt: new Date().toISOString()
        };

        user.fichas[idx] = atualizada;
        user.markModified('fichas');
        await user.save();
        return atualizada;
    }

    /** Adiciona ou define o XP de uma ficha e avalia se há nível disponível */
    async atualizarExperiencia(userId, fichaId, { amount, experience }) {
        const applyXp = (atualRaw) => {
            const atual = withNormalizedProgression(atualRaw);
            const currentXp = sanitizeXp(atual.progression.experience, 0);
            const nextXp = amount !== undefined
                ? Math.max(0, Math.min(MAX_XP, currentXp + amount))
                : sanitizeXp(experience, currentXp);

            const atualizada = {
                ...atual,
                progression: normalizeProgression({
                    ...atual.progression,
                    experience: nextXp
                }),
                updatedAt: new Date().toISOString()
            };

            return {
                ficha: atualizada,
                summary: evaluateProgression(atualizada.progression.level, nextXp)
            };
        };

        if (shouldUseMemoryStore(userId)) {
            const user = memoryUsersById.get(userId);
            if (!user) return null;
            const idx = (user.fichas || []).findIndex(f => f.id === fichaId);
            if (idx === -1) return null;

            const result = applyXp(user.fichas[idx]);
            user.fichas[idx] = result.ficha;
            return result;
        }

        if (!isValidMongoId(userId)) return null;
        const user = await User.findById(userId);
        if (!user) return null;

        const idx = (user.fichas || []).findIndex(f => f.id === fichaId);
        if (idx === -1) return null;

        const result = applyXp(user.fichas[idx]);
        user.fichas[idx] = result.ficha;
        user.markModified('fichas');
        await user.save();
        return result;
    }

    /** Remove uma ficha */
    async removerFicha(userId, fichaId) {
        if (shouldUseMemoryStore(userId)) {
            const user = memoryUsersById.get(userId);
            if (!user) return null;
            const idx = (user.fichas || []).findIndex(f => f.id === fichaId);
            if (idx === -1) return null;
            user.fichas.splice(idx, 1);
            return true;
        }

        if (!isValidMongoId(userId)) return null;
        const user = await User.findById(userId);
        if (!user) return null;

        const idx = (user.fichas || []).findIndex(f => f.id === fichaId);
        if (idx === -1) return null;

        user.fichas.splice(idx, 1);
        user.markModified('fichas');
        await user.save();
        return true;
    }
}

module.exports = userService;