const express = require('express');
const crypto = require('crypto');
const { randomUUID } = crypto;
const { MIN_LEVEL, MAX_LEVEL, MAX_XP, parseFiniteInteger } = require('./experienceTable');

class UserController {
    constructor(UserService, JwtService) {
        this.UserService = UserService;
        this.JwtService = JwtService;
        this.router = express.Router();
        this.registrarRotas();
    }

    registrarRotas() {
        this.router.post("/register", this.registrar.bind(this));
        this.router.post("/login", this.login.bind(this));
        this.router.post("/google-login", this.googleLogin.bind(this));
        this.router.get("/auth/google/url", this.googleAuthUrl.bind(this));
        this.router.get("/validate", this.JwtService.validar.bind(this.JwtService), this.validarToken.bind(this));

        // ---------- CRUD de Fichas (CharacterSheet) ----------
        const auth = this.JwtService.validar.bind(this.JwtService);
        this.router.get   ("/fichas",              auth, this.listarFichas.bind(this));
        this.router.get   ("/fichas/:fichaId",     auth, this.buscarFicha.bind(this));
        this.router.post  ("/fichas",              auth, this.criarFicha.bind(this));
        this.router.put   ("/fichas/:fichaId",     auth, this.atualizarFicha.bind(this));
        this.router.patch ("/fichas/:fichaId/xp",  auth, this.atualizarXp.bind(this));
        this.router.delete("/fichas/:fichaId",     auth, this.removerFicha.bind(this));
    }

    _resolveRedirectUri(req) {
        const requested = typeof req.query?.redirectUri === 'string' ? req.query.redirectUri.trim() : '';
        if (requested) {
            try {
                const parsed = new URL(requested);
                const appHost = process.env.APP_URL ? new URL(process.env.APP_URL).hostname : null;
                const isAllowedHost =
                    parsed.hostname === 'localhost' ||
                    parsed.hostname === '127.0.0.1' ||
                    parsed.hostname.endsWith('.vercel.app') ||
                    parsed.hostname.endsWith('.onrender.com') ||
                    parsed.hostname.endsWith('.run.app') ||
                    (appHost && parsed.hostname === appHost);
                if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && isAllowedHost) {
                    return `${parsed.origin}/auth/callback`;
                }
            } catch {
                // fallback below
            }
        }
        if (process.env.APP_URL) {
            return `${process.env.APP_URL.replace(/\/+$/, '')}/auth/callback`;
        }
        const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
        return `${proto}://${req.get('host')}/auth/callback`;
    }

    _signOAuthState(payloadObj) {
        const secret = this.JwtService.chave;
        const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
        const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
        return `${payload}.${sig}`;
    }

    _verifyOAuthState(state) {
        if (!state || typeof state !== 'string' || !state.includes('.')) return null;
        const [payload, sig] = state.split('.');
        const secret = this.JwtService.chave;
        const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
        if (sig.length !== expected.length) return null;
        if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
        try {
            const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
            if (!parsed || typeof parsed.redirectUri !== 'string') return null;
            return parsed;
        } catch {
            return null;
        }
    }

    _renderCallbackHtml(payload) {
        const serialized = JSON.stringify(payload).replace(/</g, '\\u003c');
        const isSuccess = payload.type === 'OAUTH_AUTH_SUCCESS';
        return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Autenticação Google - Ficha FM</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #0f172a; color: #f8fafc; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; }
    .box { text-align: center; padding: 2rem; max-width: 380px; }
  </style>
</head>
<body>
  <div class="box">
    <p>${isSuccess ? 'Autenticação realizada com sucesso! Esta janela será fechada.' : 'Não foi possível concluir o login com o Google.'}</p>
  </div>
  <script>
    (function () {
      var data = ${serialized};
      if (window.opener) {
        window.opener.postMessage(data, '*');
        window.close();
      } else if (data.type === 'OAUTH_AUTH_SUCCESS' && data.token) {
        localStorage.setItem('ficha_token', data.token);
        localStorage.setItem('ficha_user_email', data.email);
        window.location.href = '/';
      } else {
        window.location.href = '/';
      }
    })();
  </script>
</body>
</html>`;
    }

    async googleAuthUrl(req, resp) {
        const clientId = process.env.GOOGLE_CLIENT_ID;
        const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
        const redirectUri = this._resolveRedirectUri(req);

        if (!clientId || !clientSecret) {
            return resp.status(200).json({
                configured: false,
                redirectUri
            });
        }

        const state = this._signOAuthState({
            redirectUri,
            nonce: randomUUID(),
            ts: Date.now()
        });

        const params = new URLSearchParams({
            client_id: clientId,
            redirect_uri: redirectUri,
            response_type: 'code',
            scope: 'openid email profile',
            access_type: 'online',
            prompt: 'select_account',
            state
        });

        return resp.status(200).json({
            configured: true,
            url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
            redirectUri
        });
    }

    async googleCallback(req, resp) {
        const { code, state, error } = req.query;

        if (error) {
            return resp.status(200).send(this._renderCallbackHtml({
                type: 'OAUTH_AUTH_ERROR',
                error: String(error)
            }));
        }

        if (!code || typeof code !== 'string') {
            return resp.status(400).send(this._renderCallbackHtml({
                type: 'OAUTH_AUTH_ERROR',
                error: 'Código de autorização não informado pelo Google.'
            }));
        }

        const clientId = process.env.GOOGLE_CLIENT_ID;
        const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
        if (!clientId || !clientSecret) {
            return resp.status(500).send(this._renderCallbackHtml({
                type: 'OAUTH_AUTH_ERROR',
                error: 'Credenciais do Google OAuth não configuradas no servidor.'
            }));
        }

        const verifiedState = this._verifyOAuthState(state);
        if (!verifiedState) {
            return resp.status(400).send(this._renderCallbackHtml({
                type: 'OAUTH_AUTH_ERROR',
                error: 'Estado OAuth inválido ou expirado.'
            }));
        }

        try {
            const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                    code,
                    client_id: clientId,
                    client_secret: clientSecret,
                    redirect_uri: verifiedState.redirectUri,
                    grant_type: 'authorization_code'
                })
            });

            const tokenData = await tokenRes.json();
            if (!tokenRes.ok || !tokenData.access_token) {
                const errMsg = tokenData.error_description || tokenData.error || 'Falha ao trocar código com o Google.';
                return resp.status(400).send(this._renderCallbackHtml({
                    type: 'OAUTH_AUTH_ERROR',
                    error: errMsg
                }));
            }

            const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
                headers: { Authorization: `Bearer ${tokenData.access_token}` }
            });
            const profile = await profileRes.json();
            if (!profileRes.ok || !profile?.email) {
                return resp.status(400).send(this._renderCallbackHtml({
                    type: 'OAUTH_AUTH_ERROR',
                    error: 'Não foi possível obter o e-mail da conta Google.'
                }));
            }

            const user = await this.UserService.ensureOAuthUser(profile.id || 'google-user', profile.email);
            const token = this.JwtService.criarToken(user.email, user._id);

            return resp.status(200).send(this._renderCallbackHtml({
                type: 'OAUTH_AUTH_SUCCESS',
                email: user.email,
                token
            }));
        } catch (e) {
            console.error('Erro no callback Google OAuth:', e);
            return resp.status(500).send(this._renderCallbackHtml({
                type: 'OAUTH_AUTH_ERROR',
                error: 'Erro interno durante a autenticação com o Google.'
            }));
        }
    }

    // ---------- Auth ----------
    async googleLogin(req, resp) {
        const email = req.body?.email;
        const googleId = typeof req.body?.googleId === 'string' ? req.body.googleId : 'google-user';
        if (typeof email !== 'string' || !email.trim()) {
            return resp.status(400).json({ message: "E-mail do Google não informado" });
        }
        try {
            const user = await this.UserService.ensureOAuthUser(googleId, email.trim());
            const token = this.JwtService.criarToken(user.email, user._id);
            return resp.status(200).json({ email: user.email, token });
        } catch (e) {
            return resp.status(500).json({ message: "Erro ao autenticar com Google: " + e.message });
        }
    }

    async registrar(req, resp) {
        const { email, password, senha } = req.body || {};
        const pass = password || senha;
        if (typeof email !== 'string' || typeof pass !== 'string' || !email.trim() || !pass) {
            return resp.status(400).json({ message: "E-mail e senha são obrigatórios" });
        }

        try {
            const user = await this.UserService.save({ email: email.trim(), password: pass });
            const token = this.JwtService.criarToken(user.email, user._id);
            return resp.status(201).json({ email: user.email, token });
        } catch (e) {
            if (e.message === "Email já cadastrado")
                return resp.status(409).json({ message: e.message });
            console.error("Erro ao tentar criar novo usuário: " + e.message);
            return resp.status(500).json({ message: "Erro ao criar usuário: " + e.message });
        }
    }

    async login(req, resp) {
        const { email, password, senha } = req.body || {};
        const pass = password || senha;
        if (typeof email !== 'string' || typeof pass !== 'string' || !email.trim() || !pass) {
            return resp.status(400).json({ message: "E-mail e senha são obrigatórios" });
        }

        try {
            const user = await this.UserService.login(pass, email.trim());
            const token = this.JwtService.criarToken(user.email, user._id);
            return resp.status(200).json({ email: user.email, token });
        } catch (e) {
            return resp.status(401).json({ message: e.message });
        }
    }

    async validarToken(req, resp) {
        return resp.status(200).json({ valid: true, user: req.user });
    }

    // ---------- CRUD de Fichas ----------
    _getUserId(req) {
        return req.user?.id || req.user?._id || null;
    }

    _isValidFichaId(fichaId) {
        return typeof fichaId === 'string' && fichaId.trim().length > 0 && fichaId.length <= 128;
    }

    _validarProgressao(progression) {
        if (!progression || typeof progression !== 'object' || Array.isArray(progression)) {
            return 'Campo progression inválido.';
        }
        if (progression.level !== undefined) {
            const lvl = parseFiniteInteger(progression.level);
            if (lvl === null || lvl < MIN_LEVEL || lvl > MAX_LEVEL) {
                return `O nível deve ser um número inteiro entre ${MIN_LEVEL} e ${MAX_LEVEL}.`;
            }
        }
        if (progression.experience !== undefined) {
            const xp = parseFiniteInteger(progression.experience);
            if (xp === null || xp < 0 || xp > MAX_XP) {
                return `O XP deve ser um número inteiro entre 0 e ${MAX_XP}.`;
            }
        }
        if (progression.trainingBonus !== undefined) {
            if (typeof progression.trainingBonus !== 'number' || !Number.isFinite(progression.trainingBonus)) {
                return 'Bônus de treinamento inválido.';
            }
        }
        return null;
    }

    _validarCorpoFicha(body) {
        if (!body || typeof body !== 'object' || Array.isArray(body)) return false;
        // Campos mínimos obrigatórios pelo contrato do CharacterSheet
        if (!body.personal || typeof body.personal !== 'object' || Array.isArray(body.personal)) return false;
        if (!body.progression || typeof body.progression !== 'object' || Array.isArray(body.progression)) return false;
        return true;
    }

    /** GET /fichas -> lista todas as fichas do usuário autenticado */
    async listarFichas(req, resp) {
        const userId = this._getUserId(req);
        if (!userId) return resp.status(401).json({ message: "Usuário não autenticado" });

        try {
            const fichas = await this.UserService.listarFichas(userId);
            return resp.status(200).json(fichas);
        } catch (e) {
            return resp.status(500).json({ message: "Erro ao listar fichas: " + e.message });
        }
    }

    /** GET /fichas/:fichaId -> busca uma ficha específica */
    async buscarFicha(req, resp) {
        const userId = this._getUserId(req);
        if (!userId) return resp.status(401).json({ message: "Usuário não autenticado" });
        const { fichaId } = req.params;
        if (!this._isValidFichaId(fichaId)) return resp.status(400).json({ message: "Identificador de ficha inválido" });

        try {
            const ficha = await this.UserService.buscarFicha(userId, fichaId);
            if (!ficha) return resp.status(404).json({ message: "Ficha não encontrada" });
            return resp.status(200).json(ficha);
        } catch (e) {
            return resp.status(500).json({ message: "Erro ao buscar ficha" });
        }
    }

    /** POST /fichas -> cria uma nova ficha vinculada ao usuário logado */
    async criarFicha(req, resp) {
        const userId = this._getUserId(req);
        if (!userId) return resp.status(401).json({ message: "Usuário não autenticado" });

        if (!this._validarCorpoFicha(req.body)) {
            return resp.status(400).json({
                message: "Dados da ficha inválidos. Campos obrigatórios: personal, progression."
            });
        }

        const progressionError = this._validarProgressao(req.body.progression);
        if (progressionError) {
            return resp.status(400).json({ message: progressionError });
        }

        const agora = new Date().toISOString();
        const requestedId = this._isValidFichaId(req.body.id) ? req.body.id : randomUUID();
        const novaFicha = {
            ...req.body,
            id: requestedId,
            userId,
            createdAt: typeof req.body.createdAt === 'string' ? req.body.createdAt : agora,
            updatedAt: agora
        };

        try {
            const salva = await this.UserService.adicionarFicha(userId, novaFicha);
            return resp.status(201).json(salva);
        } catch (e) {
            return resp.status(500).json({ message: "Erro ao criar ficha" });
        }
    }

    /** PUT /fichas/:fichaId -> atualiza uma ficha existente */
    async atualizarFicha(req, resp) {
        const userId = this._getUserId(req);
        if (!userId) return resp.status(401).json({ message: "Usuário não autenticado" });
        const { fichaId } = req.params;
        if (!this._isValidFichaId(fichaId)) return resp.status(400).json({ message: "Identificador de ficha inválido" });

        if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
            return resp.status(400).json({ message: "Dados da ficha inválidos" });
        }

        if (req.body.progression !== undefined) {
            const progressionError = this._validarProgressao(req.body.progression);
            if (progressionError) {
                return resp.status(400).json({ message: progressionError });
            }
        }

        try {
            const atualizada = await this.UserService.atualizarFicha(userId, fichaId, req.body);
            if (!atualizada) return resp.status(404).json({ message: "Ficha não encontrada" });
            return resp.status(200).json(atualizada);
        } catch (e) {
            return resp.status(500).json({ message: "Erro ao atualizar ficha" });
        }
    }

    /** PATCH /fichas/:fichaId/xp -> adiciona ou define o XP do personagem */
    async atualizarXp(req, resp) {
        const userId = this._getUserId(req);
        if (!userId) return resp.status(401).json({ message: "Usuário não autenticado" });
        const { fichaId } = req.params;
        if (!this._isValidFichaId(fichaId)) return resp.status(400).json({ message: "Identificador de ficha inválido" });

        if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
            return resp.status(400).json({ message: "Payload de XP inválido" });
        }

        const hasAmount = req.body.amount !== undefined;
        const hasExperience = req.body.experience !== undefined;
        if (hasAmount === hasExperience) {
            return resp.status(400).json({ message: "Informe apenas 'amount' ou 'experience'." });
        }

        const payload = {};
        if (hasAmount) {
            const amount = parseFiniteInteger(req.body.amount);
            if (amount === null || amount === 0 || Math.abs(amount) > MAX_XP) {
                return resp.status(400).json({ message: `Informe uma quantidade inteira de XP válida (até ${MAX_XP}).` });
            }
            payload.amount = amount;
        } else {
            const experience = parseFiniteInteger(req.body.experience);
            if (experience === null || experience < 0 || experience > MAX_XP) {
                return resp.status(400).json({ message: `O XP deve ser um número inteiro entre 0 e ${MAX_XP}.` });
            }
            payload.experience = experience;
        }

        try {
            const result = await this.UserService.atualizarExperiencia(userId, fichaId, payload);
            if (!result) return resp.status(404).json({ message: "Ficha não encontrada" });
            return resp.status(200).json({
                ficha: result.ficha,
                ...result.summary
            });
        } catch (e) {
            return resp.status(500).json({ message: "Erro ao atualizar XP da ficha" });
        }
    }

    /** DELETE /fichas/:fichaId -> remove uma ficha do usuário */
    async removerFicha(req, resp) {
        const userId = this._getUserId(req);
        if (!userId) return resp.status(401).json({ message: "Usuário não autenticado" });
        const { fichaId } = req.params;
        if (!this._isValidFichaId(fichaId)) return resp.status(400).json({ message: "Identificador de ficha inválido" });

        try {
            const removida = await this.UserService.removerFicha(userId, fichaId);
            if (!removida) return resp.status(404).json({ message: "Ficha não encontrada" });
            return resp.status(204).send();
        } catch (e) {
            return resp.status(500).json({ message: "Erro ao remover ficha" });
        }
    }
}

module.exports = UserController;