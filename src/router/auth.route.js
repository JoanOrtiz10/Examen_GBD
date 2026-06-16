import { Router } from "express";
import { login, verifyOTP, logout } from "../controller/auth.controller.js";

const route = Router();

route.post("/login", login);
route.post("/verify-otp", verifyOTP);
route.post("/logout", logout);

export default route;