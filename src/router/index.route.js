import { Router } from "express";
import TournametRoute from "./tournament.route.js";
import ApuestaRoute from "./apuesta.route.js";
import UsuarioRoute from "./usuario.route.js";
import EventoRoute from "./evento.route.js";
import AuthRoute from "./auth.route.js"
import { getRedisStatus } from "../services/redis.service.js";
const router = Router();

// Health endpoint
router.get('/health', (req, res) => {
	try {
		const status = getRedisStatus();
		return res.status(200).json({
			success: true,
			service: 'redis',
			status
		});
	} catch (err) {
		return res.status(500).json({ success: false, msg: 'Error obteniendo estado', error: err?.message || err });
	}
});

router.use(TournametRoute);
router.use('/apuesta', ApuestaRoute);
router.use('/usuario' ,UsuarioRoute);
router.use('/evento' ,EventoRoute);
router.use('/auth' , AuthRoute);

export default router;