const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
email: {
type: String,
required: [true, 'Email is required'],
unique: true,
lowercase: true,
trim: true,
match: [/^\S+@\S+.\S+$/, 'Please provide a valid email']
},
password: {
type: String,
required: [true, 'Password is required'],
minlength: 8,
select: false
},
name: {
type: String,
required: [true, 'Name is required'],
trim: true
},
role: {
type: String,
enum: ['admin', 'client'],
default: 'client'
},
clientId: {
type: mongoose.Schema.Types.ObjectId,
ref: 'Client'
},
isActive: {
type: Boolean,
default: true
},
lastLogin: {
type: Date
}
}, {
timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function(next) {
if (!this.isModified('password')) return next();
this.password = await bcrypt.hash(this.password, 12);
next();
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
return await bcrypt.compare(candidatePassword, this.password);
};

// Hide password in JSON responses
userSchema.methods.toJSON = function() {
const obj = this.toObject();
delete obj.password;
return obj;
};

module.exports = mongoose.model('User', userSchema);