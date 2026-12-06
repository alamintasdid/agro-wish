/**
 * agroWish Backend - Personal User Account Profile Routes ("আমার প্রোফাইল")
 * Handles viewing & updating personal account information separately from farm profile.
 * Enforces immutability of the original registration identifier (email/phone).
 */

const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { pool } = require('../db');
const { authenticateToken } = require('../middleware/auth');
const {
  RFC_EMAIL_REGEX,
  BD_PHONE_REGEX,
  VALID_BLOOD_GROUPS,
  normalizeBdPhone,
  validatePasswordStrength,
  getLockedFields
} = require('../utils/validation');

// All personal profile endpoints require valid JWT
router.use(authenticateToken);

function formatUserRow(row) {
  const registeredWith = row.registered_with || (row.email ? 'email' : 'phone');
  return {
    id: row.user_id,
    user_id: row.user_id,
    full_name: row.full_name,
    name: row.full_name,
    email: row.email || null,
    phone: row.phone || null,
    registered_with: registeredWith,
    locked_fields: getLockedFields(registeredWith),
    blood_group: row.blood_group || null,
    nationality: row.nationality || null,
    role: row.role,
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

/**
 * GET /api/user/me
 * Returns the authenticated user's personal account details & locked identifier info
 */
router.get('/me', async (req, res) => {
  try {
    const userId = req.user.id || req.user.user_id;
    const [rows] = await pool.execute(
      `SELECT user_id, full_name, email, phone, registered_with, role,
              blood_group, nationality, created_at, updated_at
       FROM users
       WHERE user_id = ?
       LIMIT 1`,
      [userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'ব্যবহারকারীর তথ্য খুঁজে পাওয়া যায়নি।'
      });
    }

    return res.status(200).json({
      success: true,
      user: formatUserRow(rows[0])
    });
  } catch (error) {
    console.error('[GET /api/user/me Error]', {
      message: error.message,
      code: error.code,
      sqlMessage: error.sqlMessage
    });
    return res.status(500).json({
      success: false,
      message: 'ব্যক্তিগত প্রোফাইল লোড করতে সমস্যা হয়েছে।'
    });
  }
});

/**
 * PUT /api/user/me
 * Updates personal account info (full_name, blood_group, nationality, and optional unlocked secondary contact).
 * Strictly rejects any attempt to modify the locked registration identifier.
 */
router.put('/me', async (req, res) => {
  try {
    const userId = req.user.id || req.user.user_id;
    const [rows] = await pool.execute(
      `SELECT user_id, full_name, email, phone, registered_with, role,
              blood_group, nationality, created_at, updated_at
       FROM users
       WHERE user_id = ?
       LIMIT 1`,
      [userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'ব্যবহারকারীর তথ্য খুঁজে পাওয়া যায়নি।'
      });
    }

    const current = rows[0];
    const registeredWith = current.registered_with || (current.email ? 'email' : 'phone');
    const lockedFields = getLockedFields(registeredWith);

    // 1. Validate full_name
    let nextName = current.full_name;
    const incomingName = req.body.full_name !== undefined ? req.body.full_name : req.body.name;
    if (incomingName !== undefined) {
      if (typeof incomingName !== 'string' || !incomingName.trim()) {
        return res.status(400).json({
          success: false,
          message: 'পূর্ণ নাম খালি রাখা যাবে না।'
        });
      }
      const trimmedName = incomingName.trim();
      if (trimmedName.length < 2 || trimmedName.length > 100) {
        return res.status(400).json({
          success: false,
          message: 'পূর্ণ নাম কমপক্ষে ২ থেকে ১০০ অক্ষরের মধ্যে হতে হবে।'
        });
      }
      nextName = trimmedName;
    }

    // 2. Enforce locked email / allow optional secondary email
    let nextEmail = current.email || null;
    if (req.body.email !== undefined) {
      const incomingEmail = req.body.email === null || String(req.body.email).trim() === ''
        ? null
        : String(req.body.email).trim().toLowerCase();
      const currentEmailNorm = current.email ? current.email.toLowerCase() : null;

      if (lockedFields.includes('email')) {
        if (incomingEmail !== currentEmailNorm) {
          return res.status(403).json({
            success: false,
            message: 'নিবন্ধনের সময় ব্যবহৃত ইমেইল ঠিকানা পরিবর্তন করা যাবে না।'
          });
        }
      } else {
        if (incomingEmail !== null) {
          if (!RFC_EMAIL_REGEX.test(incomingEmail)) {
            return res.status(400).json({
              success: false,
              message: 'সঠিক ইমেইল ঠিকানা দিন (যেমন: farmer@example.com)।'
            });
          }
          if (incomingEmail !== currentEmailNorm) {
            const [dupEmail] = await pool.execute(
              'SELECT user_id FROM users WHERE LOWER(email) = ? AND user_id <> ? LIMIT 1',
              [incomingEmail, userId]
            );
            if (dupEmail.length > 0) {
              return res.status(409).json({
                success: false,
                message: 'এই ইমেইল ঠিকানাটি অন্য অ্যাকাউন্টে ইতিমধ্যে ব্যবহৃত হচ্ছে।'
              });
            }
          }
        }
        nextEmail = incomingEmail;
      }
    }

    // 3. Enforce locked phone / allow optional secondary phone
    let nextPhone = current.phone || null;
    if (req.body.phone !== undefined) {
      const incomingPhone = req.body.phone === null || String(req.body.phone).trim() === ''
        ? null
        : normalizeBdPhone(req.body.phone);
      const currentPhoneNorm = current.phone || null;

      if (lockedFields.includes('phone')) {
        if (incomingPhone !== currentPhoneNorm) {
          return res.status(403).json({
            success: false,
            message: 'নিবন্ধনের সময় ব্যবহৃত মোবাইল নম্বর পরিবর্তন করা যাবে না।'
          });
        }
      } else {
        if (incomingPhone !== null) {
          if (!BD_PHONE_REGEX.test(incomingPhone)) {
            return res.status(400).json({
              success: false,
              message: 'সঠিক ১১ ডিজিটের বাংলাদেশী মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।'
            });
          }
          if (incomingPhone !== currentPhoneNorm) {
            const [dupPhone] = await pool.execute(
              'SELECT user_id FROM users WHERE phone = ? AND user_id <> ? LIMIT 1',
              [incomingPhone, userId]
            );
            if (dupPhone.length > 0) {
              return res.status(409).json({
                success: false,
                message: 'এই মোবাইল নম্বরটি অন্য অ্যাকাউন্টে ইতিমধ্যে ব্যবহৃত হচ্ছে।'
              });
            }
          }
        }
        nextPhone = incomingPhone;
      }
    }

    // Safety check: ensure at least one identifier always remains
    if (!nextEmail && !nextPhone) {
      return res.status(400).json({
        success: false,
        message: 'অ্যাকাউন্টে অন্তত একটি ইমেইল অথবা মোবাইল নম্বর থাকতে হবে।'
      });
    }

    // 4. Validate optional blood_group
    let nextBloodGroup = current.blood_group || null;
    if (req.body.blood_group !== undefined) {
      if (req.body.blood_group === null || String(req.body.blood_group).trim() === '') {
        nextBloodGroup = null;
      } else {
        const bg = String(req.body.blood_group).trim().toUpperCase();
        if (!VALID_BLOOD_GROUPS.includes(bg)) {
          return res.status(400).json({
            success: false,
            message: `সঠিক রক্তের গ্রুপ নির্বাচন করুন (${VALID_BLOOD_GROUPS.join(', ')})।`
          });
        }
        nextBloodGroup = bg;
      }
    }

    // 5. Validate optional nationality
    let nextNationality = current.nationality || null;
    if (req.body.nationality !== undefined) {
      if (req.body.nationality === null || String(req.body.nationality).trim() === '') {
        nextNationality = null;
      } else {
        const nat = String(req.body.nationality).trim();
        if (nat.length > 80) {
          return res.status(400).json({
            success: false,
            message: 'জাতীয়তা সর্বোচ্চ ৮০ অক্ষরের মধ্যে লিখুন।'
          });
        }
        nextNationality = nat;
      }
    }

    // 6. Persist updates via parameterized query
    await pool.execute(
      `UPDATE users
       SET full_name = ?, email = ?, phone = ?, blood_group = ?, nationality = ?
       WHERE user_id = ?`,
      [nextName, nextEmail, nextPhone, nextBloodGroup, nextNationality, userId]
    );

    const [updatedRows] = await pool.execute(
      `SELECT user_id, full_name, email, phone, registered_with, role,
              blood_group, nationality, created_at, updated_at
       FROM users
       WHERE user_id = ?
       LIMIT 1`,
      [userId]
    );

    return res.status(200).json({
      success: true,
      message: 'আপনার ব্যক্তিগত প্রোফাইল সফলভাবে হালনাগাদ হয়েছে!',
      user: formatUserRow(updatedRows[0])
    });
  } catch (error) {
    console.error('[PUT /api/user/me Error]', {
      message: error.message,
      code: error.code,
      sqlMessage: error.sqlMessage,
      stack: error.stack
    });
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        success: false,
        message: 'এই ইমেইল অথবা মোবাইল নম্বরটি ইতিমধ্যে অন্য অ্যাকাউন্টে ব্যবহৃত হয়েছে।'
      });
    }
    return res.status(500).json({
      success: false,
      message: 'ব্যক্তিগত প্রোফাইল সংরক্ষণ করতে সার্ভারে সমস্যা হয়েছে। দয়া করে আবার চেষ্টা করুন।'
    });
  }
});

/**
 * PUT /api/user/password
 * Change password flow with current password verification + strong password validation + bcrypt
 */
router.put('/password', async (req, res) => {
  try {
    const userId = req.user.id || req.user.user_id;
    const { current_password, new_password } = req.body;

    if (!current_password || !new_password) {
      return res.status(400).json({
        success: false,
        message: 'বর্তমান পাসওয়ার্ড এবং নতুন পাসওয়ার্ড উভয়ই প্রদান করুন।'
      });
    }

    const pwdCheck = validatePasswordStrength(new_password);
    if (!pwdCheck.valid) {
      return res.status(400).json({
        success: false,
        message: pwdCheck.message
      });
    }

    const [rows] = await pool.execute(
      'SELECT user_id, password_hash FROM users WHERE user_id = ? LIMIT 1',
      [userId]
    );
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'ব্যবহারকারী খুঁজে পাওয়া যায়নি।'
      });
    }

    const isValidCurrent = await bcrypt.compare(current_password, rows[0].password_hash);
    if (!isValidCurrent) {
      return res.status(401).json({
        success: false,
        message: 'বর্তমান পাসওয়ার্ড সঠিক নয়।'
      });
    }

    const newHash = await bcrypt.hash(new_password, 10);
    await pool.execute(
      'UPDATE users SET password_hash = ? WHERE user_id = ?',
      [newHash, userId]
    );

    return res.status(200).json({
      success: true,
      message: 'আপনার পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে!'
    });
  } catch (error) {
    console.error('[PUT /api/user/password Error]', {
      message: error.message,
      code: error.code,
      sqlMessage: error.sqlMessage
    });
    return res.status(500).json({
      success: false,
      message: 'পাসওয়ার্ড পরিবর্তন করতে সার্ভারে সমস্যা হয়েছে। দয়া করে আবার চেষ্টা করুন।'
    });
  }
});

module.exports = router;
