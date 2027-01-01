// Accounts. Ang unang nag-sign up ang admin.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { UserError } = require('./minecraft');
const FILE = path.join(process.env.ZYROX_DATA || path.join(__dirname, 'data'), 'users.json');
const sessions = new Map();
const load = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return []; throw e; } };
const save = (u) => { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(u)); };
const pub = ({ name, admin, wallet }) => ({ name, admin, wallet, online: [...sessions.values()].some((s) => s.name === name && Date.now() - s.at < 10000) });
const hash = (p, salt) => crypto.scryptSync(p, salt, 32).toString('hex');
exports.enter = (mode, { name, password }) => {
  if (!/^\w{3,16}$/.test(name) || String(password).length < 6) throw new UserError('Username: 3-16 letters or numbers. Password: 6 or more.');
  const users = load();
  let u = users.find((x) => x.name.toLowerCase() === name.toLowerCase());
  if (mode === 'signup') {
    if (u) throw new UserError('Username is taken.');
    const salt = crypto.randomBytes(16).toString('hex');
    u = { name, salt, hash: hash(password, salt), admin: !users.length, wallet: 0 };
    save([...users, u]);
  } else if (!u || hash(password, u.salt) !== u.hash) throw new UserError('Wrong username or password.');
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, { name: u.name, at: Date.now() });
  return { token };
};
exports.who = (token) => {
  const s = sessions.get(token);
  const u = s && load().find((x) => x.name === s.name);
  if (!u) return null;
  s.at = Date.now();
  return pub(u);
};
exports.all = () => load().map(pub);
exports.credit = (name) => { const users = load(); const u = users.find((x) => x.name === name); if (u) { u.wallet += 100; save(users); } };
