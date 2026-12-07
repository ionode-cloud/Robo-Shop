const jwt = require('jsonwebtoken');
const User = require('../models/User');
const https = require('https');

const fetchGoogleJson = (url, fallbackMsg) => {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          const payload = JSON.parse(data);
          if (payload.error || payload.error_description) {
            reject(new Error(payload.error_description || fallbackMsg));
          } else {
            resolve(payload);
          }
        } catch (err) {
          reject(err);
        }
      });
    }).on('error', (err) => {
      reject(err);
    });
  });
};

const getGoogleUserInfo = (accessToken) =>
  fetchGoogleJson(
    `https://www.googleapis.com/oauth2/v3/userinfo?access_token=${encodeURIComponent(accessToken)}`,
    'Invalid Google access token'
  );

const verifyGoogleIdToken = async (idToken) => {
  const payload = await fetchGoogleJson(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
    'Invalid Google credential'
  );
  if (!payload.email) {
    throw new Error('Google account email is missing');
  }
  if (payload.email_verified !== true && payload.email_verified !== 'true') {
    throw new Error('Google email is not verified');
  }
  if (process.env.GOOGLE_CLIENT_ID && payload.aud !== process.env.GOOGLE_CLIENT_ID) {
    throw new Error('Google token audience mismatch');
  }
  return payload;
};


/* ── Generate JWT ── */
const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN });

const sendToken = (user, statusCode, res) => {
  const token = signToken(user._id);
  user.password = undefined;
  res.status(statusCode).json({ success: true, token, user });
};

/* ── Helper Email Validator ── */
const isValidEmail = (email) => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

/* ── POST /api/auth/register ── */
const register = async (req, res) => {
  try {
    const { fullName, email, mobile, password } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide name, email and password' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanPassword = String(password);

    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid email address' });
    }

    if (cleanPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long' });
    }

    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Email already registered' });
    }

    const user = await User.create({
      fullName: String(fullName).trim(),
      email: cleanEmail,
      mobile: String(mobile || '').trim(),
      password: cleanPassword
    });
    sendToken(user, 201, res);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'This email or mobile number is already registered' });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ── POST /api/auth/login ── */
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide email and password' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanPassword = String(password);

    const user = await User.findOne({ email: cleanEmail }).select('+password');
    if (!user || !(await user.comparePassword(cleanPassword))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Account is deactivated' });
    }

    sendToken(user, 200, res);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ── POST /api/auth/admin/login ── */
const adminLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide email and password' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanPassword = String(password);

    const user = await User.findOne({ email: cleanEmail, role: 'admin' }).select('+password');
    if (!user || !(await user.comparePassword(cleanPassword))) {
      return res.status(401).json({ success: false, message: 'Invalid admin credentials' });
    }

    sendToken(user, 200, res);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ── GET /api/auth/me ── */
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    res.status(200).json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ── PUT /api/auth/profile (User) ── */
const updateProfile = async (req, res) => {
  try {
    const { fullName, email, mobile, address, avatar, password } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (fullName) user.fullName = fullName;
    if (email) {
      const existing = await User.findOne({ email });
      if (existing && existing._id.toString() !== user._id.toString()) {
        return res.status(400).json({ success: false, message: 'Email already registered' });
      }
      user.email = email;
    }
    if (mobile !== undefined) user.mobile = mobile;
    if (address !== undefined) user.address = address;
    if (avatar !== undefined) user.avatar = avatar;
    
    if (password) {
      user.password = password;
    }

    await user.save();
    user.password = undefined;

    res.status(200).json({ success: true, user });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'This email or mobile number is already registered to another account' });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ── GET /api/auth/orders (User) ── */
const getMyOrders = async (req, res) => {
  try {
    const Order = require('../models/Order');
    const orders = await Order.find({ user: req.user._id })
      .populate('items.product', 'name image')
      .populate('courierId')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, orders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ── POST /api/auth/google-login ── */
const googleLogin = async (req, res) => {
  try {
    const { accessToken, credential } = req.body;

    if (!accessToken && !credential) {
      return res.status(400).json({ success: false, message: 'Please provide Google credentials' });
    }

    const decoded = credential
      ? await verifyGoogleIdToken(credential)
      : await getGoogleUserInfo(accessToken);
    const { sub: googleId, email, name: fullName, picture: avatar } = decoded;

    const cleanEmail = String(email).trim().toLowerCase();
    const resolvedName = fullName || cleanEmail.split('@')[0];

    let user = await User.findOne({ email: cleanEmail });

    if (user) {
      // Link Google ID if not already linked
      let updated = false;
      if (!user.googleId) {
        user.googleId = googleId;
        updated = true;
      }
      if (user.authProvider !== 'google') {
        user.authProvider = 'google';
        updated = true;
      }
      if (!user.avatar && avatar) {
        user.avatar = avatar;
        updated = true;
      }
      if (updated) {
        await user.save();
      }
    } else {
      // Create user
      user = await User.create({
        fullName: resolvedName,
        email: cleanEmail,
        googleId,
        avatar,
        authProvider: 'google',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Account is deactivated' });
    }

    sendToken(user, 200, res);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = { register, login, adminLogin, getMe, updateProfile, getMyOrders, googleLogin };
