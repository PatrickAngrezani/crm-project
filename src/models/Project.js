const mongoose = require("mongoose");

const paymentScheduleSchema = new mongoose.Schema(
  {
    description: {
      type: String,
      required: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    dueDate: {
      type: Date,
      required: true,
    },
    paidDate: Date,
    status: {
      type: String,
      enum: ["pending", "paid", "overdue"],
      default: "pending",
    },
    invoiceUrl: String,
  },
  { _id: true }
);

const milestoneSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
    },
    description: String,
    dueDate: Date,
    completedDate: Date,
    status: {
      type: String,
      enum: ["pending", "in-progress", "completed"],
      default: "pending",
    },
  },
  { _id: true }
);

const attachmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    url: {
      type: String,
      required: true,
    },
    type: String,
    size: Number,
    uploadedBy: {
      type: String,
      required: true,
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const projectSchema = new mongoose.Schema(
  {
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Client",
      required: [true, "Client is required"],
    },
    name: {
      type: String,
      required: [true, "Project name is required"],
      trim: true,
    },
    description: {
      type: String,
    },
    platformType: {
      type: String,
      enum: [
        "e-commerce",
        "saas",
        "landing-page",
        "corporate-website",
        "web-app",
        "mobile-app",
        "other",
      ],
      default: "other",
    },
    status: {
      type: String,
      enum: [
        "lead",
        "proposal-sent",
        "contract-signed",
        "in-progress",
        "review",
        "delivered",
        "completed",
        "on-hold",
        "cancelled",
      ],
      default: "lead",
    },
    priority: {
      type: String,
      enum: ["low", "medium", "high"],
      default: "medium",
    },
    totalAmount: {
      type: Number,
      required: [true, "Total amount is required"],
      min: 0,
    },
    currency: {
      type: String,
      default: "USD",
    },
    paymentSchedule: [paymentScheduleSchema],
    startDate: Date,
    expectedDelivery: Date,
    actualDelivery: Date,
    milestones: [milestoneSchema],
    attachments: [attachmentSchema],
    technologies: [
      {
        type: String,
        trim: true,
      },
    ],
    repositoryUrl: String,
    liveUrl: String,
    notes: String,
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual for total paid amount
projectSchema.virtual("totalPaid").get(function () {
  return this.paymentSchedule
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + p.amount, 0);
});

// Virtual for total pending amount
projectSchema.virtual("totalPending").get(function () {
  return this.paymentSchedule
    .filter((p) => p.status === "pending" || p.status === "overdue")
    .reduce((sum, p) => sum + p.amount, 0);
});

// Virtual for payment progress percentage
projectSchema.virtual("paymentProgress").get(function () {
  if (this.totalAmount === 0) return 0;
  return Math.round((this.totalPaid / this.totalAmount) * 100);
});

// Check and update overdue payments
projectSchema.methods.updateOverduePayments = function () {
  const now = new Date();
  this.paymentSchedule.forEach((payment) => {
    if (payment.status === "pending" && payment.dueDate < now) {
      payment.status = "overdue";
    }
  });
};

// Index for search and filtering
projectSchema.index({ name: "text", description: "text" });
projectSchema.index({ clientId: 1, status: 1 });
projectSchema.index({ "paymentSchedule.dueDate": 1 });

module.exports = mongoose.model("Project", projectSchema);
