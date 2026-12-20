import { Router } from 'express';
import destinationsRouter from './locations/destinations.js';
import hubsRouter from './locations/hubs.js';
import originHubsRouter from './locations/originHubs.js';

const router = Router();

router.use(hubsRouter);
router.use(originHubsRouter);
router.use(destinationsRouter);

export default router;
