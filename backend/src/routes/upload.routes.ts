import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { imageUpload } from '../middleware/upload.js';
import { uploadImageController } from '../controllers/upload.controller.js';

export const uploadRouter = Router();

uploadRouter.post('/image', authenticate, imageUpload, uploadImageController);
