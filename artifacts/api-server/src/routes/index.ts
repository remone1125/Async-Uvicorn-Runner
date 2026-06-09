import { Router, type IRouter } from "express";
import healthRouter from "./health";
import contestsRouter from "./contests";
import entriesRouter from "./entries";
import settingsRouter from "./settings";

const router: IRouter = Router();

router.use(healthRouter);
router.use(contestsRouter);
router.use(entriesRouter);
router.use(settingsRouter);

export default router;
