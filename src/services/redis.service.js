import { createClient } from 'redis';


const memoryStore = new Map();
const memoryExpiry = new Map();
const memoryBlacklist = new Map();
const memoryBlacklistExpiry = new Map();

// URL configurable (prefer REDIS_URL o MEMURAI_URL), por defecto localhost
const REDIS_URL = process.env.REDIS_URL || process.env.MEMURAI_URL || 'redis://localhost:6380';

// Crear cliente Redis (Memurai es compatible con el protocolo Redis)
const client = createClient({
    url: REDIS_URL,
    socket: {
        reconnectStrategy: (retries) => {
            if (retries > 10) {
                console.warn('Redis: Máximo de reintentos alcanzado. Usando almacenamiento en memoria.');
                return false; // Detener reintentos
            }
            return Math.min(retries * 100, 3000);
        },
        connectTimeout: 5000
    }
});

let useMemoryStore = false;
let isConnected = false;

client.on('error', (err) => {
    // Mostrar error y activar fallback a memoria si no hay conexión
    console.error('Redis Client Error:', err?.message || err);
    if (!client.isOpen) {
        useMemoryStore = true;
        isConnected = false;
    }
});

client.on('connect', () => {
    console.log(`Redis Client conectando (${REDIS_URL})...`);
});

client.on('ready', () => {
    console.log('Redis Client listo y conectado');
    useMemoryStore = false;
    isConnected = true;
});

// Función para limpiar OTP expirados del almacenamiento en memoria
const cleanExpiredOTP = () => {
    const now = Date.now();
    for (const [key, expiry] of memoryExpiry.entries()) {
        if (now > expiry) {
            memoryStore.delete(key);
            memoryExpiry.delete(key);
        }
    }
    // Limpiar blacklist en memoria
    for (const [token, expiry] of memoryBlacklistExpiry.entries()) {
        if (now > expiry) {
            memoryBlacklist.delete(token);
            memoryBlacklistExpiry.delete(token);
        }
    }
};

// Limpiar cada minuto
setInterval(cleanExpiredOTP, 60000);

export const connectRedis = async () => {
    // Si ya estamos usando memory store, no intentar conectar
    if (useMemoryStore) {
        return null; // Retornar null indica que usamos memory store
    }

    if (client.isOpen) {
        return client;
    }

    try {
        // Intentar conectar con timeout
        await Promise.race([
            client.connect(),
            new Promise((_, reject) =>
                setTimeout(() => reject(new Error('Timeout de conexión')), 5000)
            )
        ]);

        isConnected = true;
        useMemoryStore = false;
        console.log('Redis conectado exitosamente');
        return client;
    } catch (error) {
        console.warn('No se pudo conectar a Redis:', error?.message || error);
        useMemoryStore = true;
        isConnected = false;
        return null; // Retornar null indica memory store
    }
};

// Estado público para health checks
export const getRedisStatus = () => {
    return {
        usingMemoryStore: !!useMemoryStore,
        isConnected: !!isConnected,
        url: REDIS_URL
    };
};

// Blacklist tokens (logout) - guarda token en Redis o en memoria con TTL en segundos
export const blacklistToken = async (token, ttlSeconds) => {
    const redisClient = await connectRedis();
    const key = `blacklist:${token}`;
    if (redisClient) {
        try {
            await redisClient.setEx(key, ttlSeconds, '1');
            return true;
        } catch (err) {
            console.error('Error guardando blacklist en Redis:', err?.message || err);
            throw err;
        }
    } else {
        memoryBlacklist.set(key, '1');
        memoryBlacklistExpiry.set(key, Date.now() + ttlSeconds * 1000);
        return true;
    }
};

// Check if token is blacklisted
export const isTokenBlacklisted = async (token) => {
    const redisClient = await connectRedis();
    const key = `blacklist:${token}`;
    if (redisClient) {
        try {
            const val = await redisClient.get(key);
            return !!val;
        } catch (err) {
            console.error('Error comprobando blacklist en Redis:', err?.message || err);
            throw err;
        }
    } else {
        cleanExpiredOTP(); // limpia expirados incluyendo blacklist
        return memoryBlacklist.has(key);
    }
};

// Guardar OTP en Redis o memoria con expiración de 5 minutos (300 segundos)
export const saveOTP = async (username, otp) => {
    const redisClient = await connectRedis();
    
    const otpData = {
        otp: otp,
        expiraEn: 300
    };

    if (redisClient) {
        // Usar Redis
        try {
            await redisClient.setEx(`otp:${username}`, 300, JSON.stringify(otpData));
            return true;
        } catch (error) {
            console.error(' Error guardando OTP en Redis:', error.message);
            throw new Error(`No se pudo guardar OTP: ${error.message}`);
        }
    } else {
        // Usar almacenamiento en memoria
        const key = `otp:${username}`;
        memoryStore.set(key, JSON.stringify(otpData));
        memoryExpiry.set(key, Date.now() + 300000); // 5 minutos en milisegundos
        console.log(`OTP guardada en memoria para ${username} (expira en 5 min)`);
        return true;
    }
};

// Obtener OTP de Redis o memoria
export const getOTP = async (username) => {
    const redisClient = await connectRedis();
    
    if (redisClient) {
        // Usar Redis
        try {
            const otpData = await redisClient.get(`otp:${username}`);
            if (otpData) {
                return JSON.parse(otpData);
            }
            return null;
        } catch (error) {
            console.error('Error obteniendo OTP de Redis:', error.message);
            throw new Error(`No se pudo obtener OTP: ${error.message}`);
        }
    } else {
        // Usar almacenamiento en memoria
        const key = `otp:${username}`;
        cleanExpiredOTP(); // Limpiar expirados antes de buscar
        
        if (memoryExpiry.has(key) && Date.now() > memoryExpiry.get(key)) {
            // OTP expirado
            memoryStore.delete(key);
            memoryExpiry.delete(key);
            return null;
        }
        
        const otpData = memoryStore.get(key);
        if (otpData) {
            return JSON.parse(otpData);
        }
        return null;
    }
};

// Eliminar OTP de Redis o memoria
export const deleteOTP = async (username) => {
    const redisClient = await connectRedis();
    
    if (redisClient) {
        // Usar Redis
        try {
            await redisClient.del(`otp:${username}`);
            return true;
        } catch (error) {
            console.error('Error eliminando OTP de Redis:', error.message);
            throw new Error(`No se pudo eliminar OTP: ${error.message}`);
        }
    } else {
        // Usar almacenamiento en memoria
        const key = `otp:${username}`;
        memoryStore.delete(key);
        memoryExpiry.delete(key);
        return true;
    }
};
