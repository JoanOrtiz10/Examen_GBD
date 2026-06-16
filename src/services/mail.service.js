import nodemailer from "nodemailer";

const mailOption = {
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
        user: 'jsortizg@ufpso.edu.co',
        pass: 'wxuvpnphkswdlura'
    }
};

const transporter = nodemailer.createTransport(mailOption);

// Verificar conexión/credenciales al iniciar el módulo
transporter.verify().then(() => {
    console.log('SMTP transporter verificado: listo para enviar correos');
}).catch((err) => {
    console.error('Error verificando transporter SMTP:', err?.message || err);
});

export const sendMail = async (to, subject, message) => {
    try {
        const result = await transporter.sendMail({
            from: mailOption.auth.user,
            to,
            subject,
            html: message
        });
        console.log('Correo enviado, messageId:', result.messageId);
        return result;
    } catch (error) {
        console.error('Error enviando correo:', error?.message || error);
        throw error;
    }
};

export const verifyTransporter = () => {
    return transporter.verify();
};

