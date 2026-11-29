(function (global) {
  "use strict";

  const ACCOUNTS_KEY = "memtrace.accounts.v1";
  const SESSION_KEY = "memtrace.session.v1";
  const ITERATIONS = 120000;

  function bytesToHex(bytes) {
    return Array.prototype.map
      .call(new Uint8Array(bytes), function (b) {
        return b.toString(16).padStart(2, "0");
      })
      .join("");
  }

  function hexToBytes(hex) {
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++) {
      out[i] = parseInt(hex.substr(i * 2, 2), 16);
    }
    return out;
  }

  function randomSalt() {
    const salt = new Uint8Array(16);
    crypto.getRandomValues(salt);
    return bytesToHex(salt);
  }

  async function derive(password, saltHex, iterations) {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: hexToBytes(saltHex), iterations: iterations, hash: "SHA-256" },
      key,
      256
    );
    return bytesToHex(bits);
  }

  function readAccounts() {
    try {
      const raw = localStorage.getItem(ACCOUNTS_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (err) {
      return [];
    }
  }

  function writeAccounts(list) {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list));
  }

  function normalizeName(name) {
    return String(name || "").trim();
  }

  const Auth = {
    supported: !!(global.crypto && global.crypto.subtle && global.crypto.getRandomValues),

    accounts() {
      return readAccounts();
    },

    current() {
      const id = localStorage.getItem(SESSION_KEY);
      if (!id) return null;
      return (
        readAccounts().find(function (account) {
          return String(account.id) === String(id);
        }) || null
      );
    },

    async register(username, password) {
      if (!this.supported) {
        throw new Error("当前浏览器不支持本地加密，请用系统浏览器打开");
      }
      const name = normalizeName(username);
      if (name.length < 2 || name.length > 20) {
        throw new Error("账号需为 2~20 个字符");
      }
      if (/\s/.test(name)) {
        throw new Error("账号不能包含空格");
      }
      if (String(password).length < 6) {
        throw new Error("密码至少 6 位");
      }
      const list = readAccounts();
      if (
        list.some(function (account) {
          return account.username.toLowerCase() === name.toLowerCase();
        })
      ) {
        throw new Error("该账号已存在，请直接登录");
      }

      const salt = randomSalt();
      const hash = await derive(String(password), salt, ITERATIONS);
      const account = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
        username: name,
        salt: salt,
        hash: hash,
        iterations: ITERATIONS,
        created_at: new Date().toISOString(),
      };
      list.push(account);
      writeAccounts(list);
      localStorage.setItem(SESSION_KEY, account.id);
      return account;
    },

    async login(username, password) {
      const name = normalizeName(username);
      const account = readAccounts().find(function (item) {
        return item.username.toLowerCase() === name.toLowerCase();
      });
      if (!account) {
        throw new Error("账号不存在，请先注册");
      }
      const hash = await derive(String(password), account.salt, account.iterations || ITERATIONS);
      if (hash !== account.hash) {
        throw new Error("密码不正确");
      }
      localStorage.setItem(SESSION_KEY, account.id);
      return account;
    },

    logout() {
      localStorage.removeItem(SESSION_KEY);
    },
  };

  global.Auth = Auth;
})(window);
