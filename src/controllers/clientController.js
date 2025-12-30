const Client = require("../models/Client");
const User = require("../models/User");
const Project = require("../models/Project");

// @desc    Get all clients
// @route   GET /api/clients
// @access  Private/Admin
exports.getClients = async (req, res, next) => {
  try {
    const { status, search, page = 1, limit = 20 } = req.query;

    let query = {};

    // Filter by status
    if (status) {
      query.status = status;
    }

    // Search by name, company, or email
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { company: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }

    const skip = (page - 1) * limit;

    const clients = await Client.find(query)
      .populate("userId", "email name")
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(skip);

    const total = await Client.countDocuments(query);

    res.status(200).json({
      success: true,
      count: clients.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / limit),
      data: clients,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single client
// @route   GET /api/clients/:id
// @access  Private
exports.getClient = async (req, res, next) => {
  try {
    const client = await Client.findById(req.params.id).populate(
      "userId",
      "email name lastLogin"
    );

    if (!client) {
      return res.status(404).json({
        success: false,
        message: "Client not found",
      });
    }

    // Get client's projects
    const projects = await Project.find({ clientId: client._id }).select(
      "name status totalAmount paymentSchedule"
    );

    res.status(200).json({
      success: true,
      data: {
        client,
        projects,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create client
// @route   POST /api/clients
// @access  Private/Admin
exports.createClient = async (req, res, next) => {
  try {
    const clientData = req.body;

    // Create client
    const client = await Client.create(clientData);

    // If createPortalAccount is true, create user account
    if (req.body.createPortalAccount && req.body.portalPassword) {
      const user = await User.create({
        email: client.email,
        password: req.body.portalPassword,
        name: client.name,
        role: "client",
        clientId: client._id,
      });

      client.userId = user._id;
      await client.save();
    }

    res.status(201).json({
      success: true,
      data: client,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update client
// @route   PUT /api/clients/:id
// @access  Private/Admin
exports.updateClient = async (req, res, next) => {
  try {
    const client = await Client.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    if (!client) {
      return res.status(404).json({
        success: false,
        message: "Client not found",
      });
    }

    res.status(200).json({
      success: true,
      data: client,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete client
// @route   DELETE /api/clients/:id
// @access  Private/Admin
exports.deleteClient = async (req, res, next) => {
  try {
    const client = await Client.findById(req.params.id);

    if (!client) {
      return res.status(404).json({
        success: false,
        message: "Client not found",
      });
    }

    // Check if client has active projects
    const activeProjects = await Project.countDocuments({
      clientId: client._id,
      status: { $in: ["in-progress", "contract-signed"] },
    });

    if (activeProjects > 0) {
      return res.status(400).json({
        success: false,
        message: "Cannot delete client with active projects",
      });
    }

    // Delete associated user account
    if (client.userId) {
      await User.findByIdAndDelete(client.userId);
    }

    await client.deleteOne();

    res.status(200).json({
      success: true,
      message: "Client deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get client statistics
// @route   GET /api/clients/:id/stats
// @access  Private/Admin
exports.getClientStats = async (req, res, next) => {
  try {
    const clientId = req.params.id;

    const projects = await Project.find({ clientId });

    const stats = {
      totalProjects: projects.length,
      activeProjects: projects.filter((p) => p.status === "in-progress").length,
      completedProjects: projects.filter((p) => p.status === "completed")
        .length,
      totalRevenue: projects.reduce((sum, p) => sum + p.totalAmount, 0),
      totalPaid: projects.reduce((sum, p) => sum + p.totalPaid, 0),
      totalPending: projects.reduce((sum, p) => sum + p.totalPending, 0),
    };

    res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
};
