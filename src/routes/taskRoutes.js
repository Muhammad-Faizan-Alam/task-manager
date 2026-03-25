const express = require('express');
const upload = require('../config/upload');
const {
  createTask,
  getTasks,
  getTask,
  updateTask,
  deleteTask,
  markAsCompleted,
  deleteTaskImage,
  updateTaskPositions,
} = require('../controllers/taskController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.route('/')
  .get(getTasks)
  .post(upload.single('uploadTaskImage'), createTask);

router.route('/:id')
  .get(getTask)
  .put(upload.single('uploadTaskImage'), updateTask)
  .delete(deleteTask);

router.put('/:id/complete', markAsCompleted);
router.delete('/:id/image', deleteTaskImage);
router.post('/reorder/positions', updateTaskPositions);

module.exports = router;
