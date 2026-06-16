import { sendMail, verifyTransporter } from '../src/services/mail.service.js';

const testEmail = process.env.TEST_EMAIL;

(async () => {
    try {
        await verifyTransporter();
        console.log('verifyTransporter: conexión SMTP OK');
    } catch (err) {
        console.error('verifyTransporter: fallo al conectar SMTP:', err?.message || err);
    }

    if (!testEmail) {
        console.log('No TEST_EMAIL definido. Para enviar un correo de prueba exporta TEST_EMAIL y vuelve a ejecutar este script.');
        console.log('Ejemplo (PowerShell): $env:TEST_EMAIL="tu@correo.com"; node scripts/send-test-mail.js');
        process.exit(0);
    }

    try {
        const result = await sendMail(testEmail, 'Prueba de envío', '<p>Este es un correo de prueba.</p>');
        console.log('Resultado de envío:', result);
    } catch (err) {
        console.error('Fallo al enviar correo de prueba:', err?.message || err);
        process.exit(1);
    }
})();
