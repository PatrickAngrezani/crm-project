const express = require('express');
const {
  getProjects,
  getProject,
  createProject,
  updateProject,
  deleteProject,
  updatePayment,
  updateMilestone,
  addAttachment
} = require('../controllers/projectController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(protect);

router.route('/')
  .get(getProjects)
  .post(authorize('admin'), createProject);

router.route('/:id')
  .get(getProject)
  .put(authorize('admin'), updateProject)
  .delete(authorize('admin'), deleteProject);

router.put('/:id/payments/:paymentId', authorize('admin'), updatePayment);
router.put('/:id/milestones/:milestoneId', authorize('admin'), updateMilestone);
router.post('/:id/attachments', addAttachment);

module.exports = router;