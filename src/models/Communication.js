const mongoose = require('mongoose');

const communicationSchema = new mongoose.Schema({
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client',
    required: [true, 'Client is required']
  },
  projectId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project'
  },
  type: {
    type: String,
    enum: ['email', 'call', 'meeting', 'note', 'message'],
    required: true
  },
  subject: {
    type: String,
    trim: true
  },
  content: {
    type: String,
    required: [true, 'Content is required']
  },
  date: {
    type: Date,
    default: Date.now
  },
  direction: {
    type: String,
    enum: ['inbound', 'outbound'],
    default: 'outbound'
  },
  attachments: [{
    name: String,
    url: String
  }]
}, {
  timestamps: true
});

// Index for filtering and search
communicationSchema.index({ clientId: 1, date: -1 });
communicationSchema.index({ projectId: 1, date: -1 });
communicationSchema.index({ content: 'text', subject: 'text' });

module.exports = mongoose.model('Communication', communicationSchema);