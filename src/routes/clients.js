const express = require('express');
const {
getClients,
getClient,
createClient,
updateClient,
deleteClient,
getClientStats
} = require('../controllers/clientController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(protect);

// Admin-only routes
router.route('/')
.get(authorize('admin'), getClients)
.post(authorize('admin'), createClient);

router.route('/:id')
.get(getClient)
.put(authorize('admin'), updateClient)
.delete(authorize('admin'), deleteClient);

router.get('/:id/stats', authorize('admin'), getClientStats);

module.exports = router;








