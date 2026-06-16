import { createClient } from 'redis';

const REDIS_URL = process.env.REDIS_URL || process.env.MEMURAI_URL || 'redis://localhost:6379';

console.log(`Verificando conexión a Redis (${REDIS_URL})...\n`);

const client = createClient({
    url: REDIS_URL,
    socket: {
        connectTimeout: 3000
    }
});

try {
    await client.connect();
    const result = await client.ping();
    
    if (result === 'PONG') {
        console.log('Redis está funcionando correctamente!');
        console.log(`Conexión exitosa a ${REDIS_URL}\n`);
        
        // Probar operaciones básicas
        await client.setEx('test:key', 10, 'test-value');
        const value = await client.get('test:key');
        await client.del('test:key');
        
        if (value === 'test-value') {
            console.log('Operaciones de lectura/escritura funcionando correctamente\n');
        }
    }
    
    await client.quit();
    process.exit(0);
} catch (error) {
    console.error('Redis NO está disponible\n', error?.message || error);
    process.exit(1);
}

