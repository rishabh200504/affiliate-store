/**
 * Simple header-based authentication middleware for admin routes.
 * The client must send:  x-admin-password: <ADMIN_PASSWORD from .env>
 */
const adminAuth = (req, res, next) => {
  const providedPassword = req.headers['x-admin-password'];

  if (!providedPassword) {
    return res.status(401).json({
      success: false,
      message: 'Access denied. Admin password header is missing.',
    });
  }

  if (providedPassword !== process.env.ADMIN_PASSWORD) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Invalid admin password.',
    });
  }

  next();
};

module.exports = adminAuth;
