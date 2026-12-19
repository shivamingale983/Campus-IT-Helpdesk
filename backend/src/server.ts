import express from 'express'
import helmet from 'helmet'
import OpenAI from 'openai'
import dotenv from 'dotenv'
import jwt from 'jsonwebtoken'
import cookieParser from 'cookie-parser'
import { rateLimit } from 'express-rate-limit'
import { connectMCP, searchKnowledgeBase } from './mcpClient.js'
import db from './db.js'

dotenv.config()

const app = express()
const PORT = 5000

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

app.use(helmet())
app.use(express.json({ limit: '10kb' }))
app.use(cookieParser())

// Login Rate Limiting
const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: 'Too many login attempts. Please try again later.',
  },
})

// Admin Authentication Middleware
function verifyAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
) {
  const token = req.cookies?.admin_token
  const jwtSecret = process.env.JWT_SECRET

  if (!token || !jwtSecret) {
    res.status(401).json({
      error: 'Unauthorized. Please login as admin.',
    })
    return
  }

  try {
    const decoded = jwt.verify(token, jwtSecret) as {
      role: string
    }

    if (decoded.role !== 'admin') {
      res.status(403).json({
        error: 'Admin access required.',
      })
      return
    }

    next()
  } catch {
    res.status(401).json({
      error: 'Session expired. Please login again.',
    })
  }
}

// Admin Login API
app.post('/api/admin/login', adminLoginLimiter, (req, res) => {
  const { username, password } = req.body
  const jwtSecret = process.env.JWT_SECRET

  if (!jwtSecret || jwtSecret.length < 32) {
    res.status(500).json({
      error: 'Server authentication configuration error.',
    })
    return
  }

  if (
    typeof username !== 'string' ||
    typeof password !== 'string' ||
    !process.env.ADMIN_USERNAME ||
    !process.env.ADMIN_PASSWORD
  ) {
    res.status(400).json({
      error: 'Invalid login details.',
    })
    return
  }

  if (
    username === process.env.ADMIN_USERNAME &&
    password === process.env.ADMIN_PASSWORD
  ) {
    const token = jwt.sign(
      { role: 'admin' },
      jwtSecret,
      { expiresIn: '1h' },
    )

    res.cookie('admin_token', token, {
      httpOnly: true,
      secure: false,
      sameSite: 'strict',
      maxAge: 60 * 60 * 1000,
      path: '/',
    })

    res.json({
      message: 'Admin Login Successful!',
    })
    return
  }

  res.status(401).json({
    error: 'Invalid username or password.',
  })
})

// Admin Logout API
app.post('/api/admin/logout', (req, res) => {
  res.clearCookie('admin_token', {
    httpOnly: true,
    secure: false,
    sameSite: 'strict',
    path: '/',
  })

  res.json({
    message: 'Admin logged out successfully.',
  })
})

// AI Helpdesk Route
app.post('/api/ask', async (req, res) => {
  try {
    const { issue } = req.body

    if (typeof issue !== 'string' || !issue.trim() || issue.length > 1000) {
      res.status(400).json({
        error: 'Please enter a valid problem (maximum 1000 characters).',
      })
      return
    }

    const knowledgeResult = await searchKnowledgeBase(issue)

    const knowledgeText = knowledgeResult.content
      .filter((item) => item.type === 'text')
      .map((item) => item.text)
      .join('\n')

    const response = await openai.responses.create({
      model: 'gpt-6.3-astra',
      instructions:
        'You are a Campus IT Helpdesk Assistant. Use the provided campus knowledge base information to help students. Give simple, safe, step-by-step solutions. If no matching solution is found, advise the student to contact college IT staff.',
      input: `Student problem: ${issue}\n\nCampus Knowledge Base:\n${knowledgeText}`,
      max_output_tokens: 250,
    })

    res.json({
      answer: response.output_text,
    })
  } catch (error) {
    console.error('AI Error:', error)
    res.status(500).json({
      error: 'Unable to get an AI response. Please try again.',
    })
  }
})

// Create Support Ticket API
app.post('/api/tickets', async (req, res) => {
  try {
    const {
      student_name,
      issue_category,
      issue_description,
    } = req.body

    if (
      typeof student_name !== 'string' ||
      !student_name.trim() ||
      student_name.length > 100 ||
      typeof issue_category !== 'string' ||
      !issue_category.trim() ||
      issue_category.length > 100 ||
      typeof issue_description !== 'string' ||
      !issue_description.trim() ||
      issue_description.length > 5000
    ) {
      res.status(400).json({
        error: 'Please provide valid ticket details.',
      })
      return
    }

    const [result] = await db.execute(
      `INSERT INTO support_tickets
       (student_name, issue_category, issue_description)
       VALUES (?, ?, ?)`,
      [
        student_name.trim(),
        issue_category.trim(),
        issue_description.trim(),
      ],
    )

    res.status(201).json({
      message: 'Support Ticket Created Successfully!',
      ticket_id: (result as { insertId: number }).insertId,
      status: 'Open',
    })
  } catch (error) {
    console.error('Ticket Creation Error:', error)
    res.status(500).json({
      error: 'Unable to create support ticket.',
    })
  }
})

// Get All Support Tickets API - Admin Only
app.get('/api/tickets', verifyAdmin, async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT * FROM support_tickets ORDER BY created_at DESC',
    )

    res.json(rows)
  } catch (error) {
    console.error('All Tickets Fetch Error:', error)
    res.status(500).json({
      error: 'Unable to fetch all support tickets.',
    })
  }
})

// Track Support Ticket by ID
app.get('/api/tickets/:id', async (req, res) => {
  try {
    const ticketId = Number(req.params.id)

    if (!Number.isInteger(ticketId) || ticketId <= 0) {
      res.status(400).json({
        error: 'Please provide a valid ticket ID.',
      })
      return
    }

    const [rows] = await db.execute(
      'SELECT ticket_id, issue_category, status, created_at FROM support_tickets WHERE ticket_id = ?',
      [ticketId],
    )

    const tickets = rows as Array<{
      ticket_id: number
      issue_category: string
      status: string
      created_at: Date
    }>

    if (tickets.length === 0) {
      res.status(404).json({
        error: 'Ticket not found.',
      })
      return
    }

    res.json(tickets[0])
  } catch (error) {
    console.error('Ticket Fetch Error:', error)
    res.status(500).json({
      error: 'Unable to fetch ticket details.',
    })
  }
})

// Update Ticket Status API - Admin Only
app.put('/api/tickets/:id/status', verifyAdmin, async (req, res) => {
  try {
    const ticketId = Number(req.params.id)
    const { status } = req.body

    const allowedStatuses = ['Open', 'In Progress', 'Resolved']

    if (!Number.isInteger(ticketId) || ticketId <= 0) {
      res.status(400).json({
        error: 'Please provide a valid Ticket ID.',
      })
      return
    }

    if (
      typeof status !== 'string' ||
      !allowedStatuses.includes(status)
    ) {
      res.status(400).json({
        error: 'Invalid status. Use Open, In Progress or Resolved.',
      })
      return
    }

    const [result] = await db.execute(
      'UPDATE support_tickets SET status = ? WHERE ticket_id = ?',
      [status, ticketId],
    )

    const updateResult = result as { affectedRows: number }

    if (updateResult.affectedRows === 0) {
      res.status(404).json({
        error: 'Ticket not found.',
      })
      return
    }

    res.json({
      message: 'Ticket Status Updated Successfully!',
      ticket_id: ticketId,
      status,
    })
  } catch (error) {
    console.error('Ticket Status Update Error:', error)
    res.status(500).json({
      error: 'Unable to update ticket status.',
    })
  }
})

// Home Route
app.get('/', (req, res) => {
  res.send('Campus IT Helpdesk Backend is Running!')
})

// Connect MCP and Start Backend
connectMCP()
  .then(() => {
    app.listen(PORT, '127.0.0.1', () => {
      console.log('Connected to Campus IT MCP Server!')
      console.log(`Server running at http://localhost:${PORT}`)
    })
  })
  .catch((error) => {
    console.error('MCP connection failed:', error)
  })
