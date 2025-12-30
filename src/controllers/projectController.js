const Project = require('../models/Project');
const Client = require('../models/Client');

// @desc    Get all projects
// @route   GET /api/projects
// @access  Private
exports.getProjects = async (req, res, next) => {
  try {
    const { status, clientId, search, page = 1, limit = 20 } = req.query;

    let query = {};

    // If user is client, only show their projects
    if (req.user.role === 'client') {
      query.clientId = req.user.clientId;
    }

    // Filter by status
    if (status) {
      query.status = status;
    }

    // Filter by client
    if (clientId && req.user.role === 'admin') {
      query.clientId = clientId;
    }

    // Search by name or description
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (page - 1) * limit;

    const projects = await Project.find(query)
      .populate('clientId', 'name company email')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(skip);

    // Update overdue payments
    projects.forEach(project => {
      project.updateOverduePayments();
      project.save();
    });

    const total = await Project.countDocuments(query);

    res.status(200).json({
      success: true,
      count: projects.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / limit),
      data: projects
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single project
// @route   GET /api/projects/:id
// @access  Private
exports.getProject = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id)
      .populate('clientId', 'name company email phone');

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found'
      });
    }

    // Check if client can access this project
    if (req.user.role === 'client' && project.clientId._id.toString() !== req.user.clientId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to access this project'
      });
    }

    project.updateOverduePayments();
    await project.save();

    res.status(200).json({
      success: true,
      data: project
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create project
// @route   POST /api/projects
// @access  Private/Admin
exports.createProject = async (req, res, next) => {
  try {
    // Verify client exists
    const client = await Client.findById(req.body.clientId);
    if (!client) {
      return res.status(404).json({
        success: false,
        message: 'Client not found'
      });
    }

    const project = await Project.create(req.body);

    // Update client status to active if they're a lead
    if (client.status === 'lead') {
      client.status = 'active';
      await client.save();
    }

    const populatedProject = await Project.findById(project._id)
      .populate('clientId', 'name company email');

    res.status(201).json({
      success: true,
      data: populatedProject
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update project
// @route   PUT /api/projects/:id
// @access  Private/Admin
exports.updateProject = async (req, res, next) => {
  try {
    let project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found'
      });
    }

    project = await Project.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true
      }
    ).populate('clientId', 'name company email');

    res.status(200).json({
      success: true,
      data: project
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete project
// @route   DELETE /api/projects/:id
// @access  Private/Admin
exports.deleteProject = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found'
      });
    }

    await project.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Project deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update payment status
// @route   PUT /api/projects/:id/payments/:paymentId
// @access  Private/Admin
exports.updatePayment = async (req, res, next) => {
  try {
    const { id, paymentId } = req.params;
    const { status, paidDate } = req.body;

    const project = await Project.findById(id);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found'
      });
    }

    const payment = project.paymentSchedule.id(paymentId);

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment not found'
      });
    }

    if (status) payment.status = status;
    if (paidDate) payment.paidDate = new Date(paidDate);
    
    // Auto-set paidDate if marking as paid
    if (status === 'paid' && !payment.paidDate) {
      payment.paidDate = new Date();
    }

    await project.save();

    res.status(200).json({
      success: true,
      data: project
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update milestone status
// @route   PUT /api/projects/:id/milestones/:milestoneId
// @access  Private/Admin
exports.updateMilestone = async (req, res, next) => {
  try {
    const { id, milestoneId } = req.params;
    const { status, completedDate } = req.body;

    const project = await Project.findById(id);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found'
      });
    }

    const milestone = project.milestones.id(milestoneId);

    if (!milestone) {
      return res.status(404).json({
        success: false,
        message: 'Milestone not found'
      });
    }

    if (status) milestone.status = status;
    if (completedDate) milestone.completedDate = new Date(completedDate);
    
    // Auto-set completedDate if marking as completed
    if (status === 'completed' && !milestone.completedDate) {
      milestone.completedDate = new Date();
    }

    await project.save();

    res.status(200).json({
      success: true,
      data: project
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add attachment to project
// @route   POST /api/projects/:id/attachments
// @access  Private
exports.addAttachment = async (req, res, next) => {
  try {
    const { name, url, type, size } = req.body;

    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found'
      });
    }

    project.attachments.push({
      name,
      url,
      type,
      size,
      uploadedBy: req.user.name || req.user.email
    });

    await project.save();

    res.status(200).json({
      success: true,
      data: project
    });
  } catch (error) {
    next(error);
  }
};