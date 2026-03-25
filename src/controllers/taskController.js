const Task = require('../models/Task');
const fs = require('fs');
const path = require('path');

exports.createTask = async (req, res) => {
  try {
    req.body.createdBy = req.user.id;

    if (req.file) {
      req.body.uploadTaskImage = `/uploads/tasks/${req.file.filename}`;
    }

    const task = await Task.create(req.body);

    res.status(201).json({
      success: true,
      data: task,
    });
  } catch (error) {
    if (req.file) {
      fs.unlinkSync(req.file.path);
    }
    console.error(error);
    res.status(500).json({
      success: false,
      error: 'Server Error',
    });
  }
};

exports.getTasks = async (req, res) => {
  try {
    const { status, priority, sortByDueDate, search, page = 1, limit = 10 } = req.query;

    let query = { createdBy: req.user.id };

    if (status) {
      query.status = status;
    }

    if (priority) {
      query.priority = priority;
    }

    if (search) {
      query.title = { $regex: search, $options: 'i' };
    }

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;

    let sort = {};
    if (sortByDueDate === 'asc') {
      sort.dueDate = 1;
    } else if (sortByDueDate === 'desc') {
      sort.dueDate = -1;
    } else {
      // Sort by position by default (drag-and-drop order)
      sort.position = 1;
    }

    const tasks = await Task.find(query)
      .sort(sort)
      .skip(skip)
      .limit(limitNum);

    const total = await Task.countDocuments(query);

    res.status(200).json({
      success: true,
      data: tasks,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      error: 'Server Error',
    });
  }
};

exports.getTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        success: false,
        error: 'Task not found',
      });
    }

    if (task.createdBy.toString() !== req.user.id) {
      return res.status(401).json({
        success: false,
        error: 'Not authorized to access this task',
      });
    }

    res.status(200).json({
      success: true,
      data: task,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      error: 'Server Error',
    });
  }
};

exports.updateTask = async (req, res) => {
  try {
    let task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        success: false,
        error: 'Task not found',
      });
    }

    if (task.createdBy.toString() !== req.user.id) {
      return res.status(401).json({
        success: false,
        error: 'Not authorized to update this task',
      });
    }

    if (req.file) {
      // Delete old image if it exists
      if (task.uploadTaskImage) {
        const oldImagePath = path.join(__dirname, '../../', task.uploadTaskImage);
        if (fs.existsSync(oldImagePath)) {
          fs.unlinkSync(oldImagePath);
        }
      }
      // Add new image path
      req.body.uploadTaskImage = `/uploads/tasks/${req.file.filename}`;
    }

    task = await Task.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    res.status(200).json({
      success: true,
      data: task,
    });
  } catch (error) {
    // If there's an error and new image was uploaded, delete it
    if (req.file) {
      fs.unlinkSync(req.file.path);
    }
    console.error(error);
    res.status(500).json({
      success: false,
      error: 'Server Error',
    });
  }
};

exports.deleteTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        success: false,
        error: 'Task not found',
      });
    }

    if (task.createdBy.toString() !== req.user.id) {
      return res.status(401).json({
        success: false,
        error: 'Not authorized to delete this task',
      });
    }

    // Delete associated image if it exists
    if (task.uploadTaskImage) {
      const imagePath = path.join(__dirname, '../../', task.uploadTaskImage);
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
      }
    }

    await task.deleteOne();

    res.status(200).json({
      success: true,
      data: {},
      message: 'Task deleted successfully',
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      error: 'Server Error',
    });
  }
};

exports.markAsCompleted = async (req, res) => {
  try {
    let task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        success: false,
        error: 'Task not found',
      });
    }

    if (task.createdBy.toString() !== req.user.id) {
      return res.status(401).json({
        success: false,
        error: 'Not authorized to update this task',
      });
    }

    task = await Task.findByIdAndUpdate(
      req.params.id,
      { status: 'Completed' },
      {
        new: true,
        runValidators: true,
      }
    );

    res.status(200).json({
      success: true,
      data: task,
      message: 'Task marked as completed',
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      error: 'Server Error',
    });
  }
};

exports.deleteTaskImage = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        success: false,
        error: 'Task not found',
      });
    }

    // Check if task belongs to user
    if (task.createdBy.toString() !== req.user.id) {
      return res.status(401).json({
        success: false,
        error: 'Not authorized to delete this image',
      });
    }

    // Delete image file
    if (task.uploadTaskImage) {
      const imagePath = path.join(__dirname, '../../', task.uploadTaskImage);
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
      }

      // Remove image reference from task
      task.uploadTaskImage = '';
      await task.save();

      res.status(200).json({
        success: true,
        message: 'Image deleted successfully',
        data: task,
      });
    } else {
      res.status(404).json({
        success: false,
        error: 'No image found for this task',
      });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      error: 'Server Error',
    });
  }
};

// Update task positions (for drag-and-drop)
exports.updateTaskPositions = async (req, res) => {
  try {
    const { tasks } = req.body; // Array of { id, position }

    if (!Array.isArray(tasks)) {
      return res.status(400).json({
        success: false,
        error: 'Tasks must be an array',
      });
    }

    // Verify all tasks belong to the user and update in bulk
    const bulkOps = tasks.map((item) => ({
      updateOne: {
        filter: {
          _id: item.id,
          createdBy: req.user.id, // Ensure user owns the task
        },
        update: { position: item.position },
      },
    }));

    const result = await Task.bulkWrite(bulkOps);

    res.status(200).json({
      success: true,
      data: result,
      message: 'Task positions updated successfully',
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      error: 'Server Error',
    });
  }
};
