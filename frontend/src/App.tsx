
import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import './App.css'

type Page = 'student' | 'ask' | 'create' | 'track' | 'admin'

type Ticket = {
  ticket_id: number
  student_name: string
  issue_category: string
  issue_description: string
  status: string
  created_at: string
}

const API = ''

const categories = [
  'Computer Problem',
  'Internet Problem',
  'Printer Problem',
  'Software Problem',
  'Login Problem',
  'Other',
]

function App() {
  const [page, setPage] = useState<Page>('student')

  const [issue, setIssue] = useState('')
  const [category, setCategory] = useState(categories[0])
  const [answer, setAnswer] = useState('')
  const [aiLoading, setAiLoading] = useState(false)

  const [studentName, setStudentName] = useState('')
  const [ticketCategory, setTicketCategory] = useState(categories[0])
  const [ticketDescription, setTicketDescription] = useState('')
  const [createdTicketId, setCreatedTicketId] = useState<number | null>(null)
  const [createMessage, setCreateMessage] = useState('')
  const [createLoading, setCreateLoading] = useState(false)

  const [ticketId, setTicketId] = useState('')
  const [ticket, setTicket] = useState<Ticket | null>(null)
  const [ticketError, setTicketError] = useState('')
  const [trackLoading, setTrackLoading] = useState(false)

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [adminLoggedIn, setAdminLoggedIn] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)

  const [allTickets, setAllTickets] = useState<Ticket[]>([])
  const [adminMessage, setAdminMessage] = useState('')
  const [adminLoading, setAdminLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!issue.trim()) return

    setAiLoading(true)
    setAnswer('')

    try {
      const response = await fetch(`${API}/api/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ issue: `${category}: ${issue}` }),
      })

      const data = await response.json()
      if (!response.ok) {
        setAnswer(data.error || 'Something went wrong.')
        return
      }
      setAnswer(data.answer)
    } catch {
      setAnswer('Backend connection failed!')
    } finally {
      setAiLoading(false)
    }
  }

  async function handleCreateTicket(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setCreateMessage('')
    setCreatedTicketId(null)
    setCreateLoading(true)

    try {
      const response = await fetch(`${API}/api/tickets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_name: studentName,
          issue_category: ticketCategory,
          issue_description: ticketDescription,
        }),
      })

      const data = await response.json()
      if (!response.ok) {
        setCreateMessage(data.error || 'Unable to create ticket.')
        return
      }

      setCreatedTicketId(data.ticket_id)
      setCreateMessage(data.message)
      setTicketId(String(data.ticket_id))
      setStudentName('')
      setTicketDescription('')
    } catch {
      setCreateMessage('Backend connection failed!')
    } finally {
      setCreateLoading(false)
    }
  }

  async function handleTrackTicket(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setTicket(null)
    setTicketError('')

    const id = Number(ticketId)
    if (!ticketId.trim() || !Number.isInteger(id) || id <= 0) {
      setTicketError('Please enter a valid Ticket ID.')
      return
    }

    setTrackLoading(true)
    try {
      const response = await fetch(`${API}/api/tickets/${id}`)
      const data = await response.json()

      if (!response.ok) {
        setTicketError(data.error || 'Ticket not found.')
        return
      }
      setTicket(data)
    } catch {
      setTicketError('Backend connection failed!')
    } finally {
      setTrackLoading(false)
    }
  }

  async function handleAdminLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoginError('')
    setLoginLoading(true)

    try {
      const response = await fetch(`${API}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })

      const data = await response.json()

      if (!response.ok) {
        setLoginError(data.error || 'Login failed.')
        return
      }

      setAdminLoggedIn(true)
      setPassword('')
      setPage('admin')
      await loadAllTickets()
    } catch {
      setLoginError('Backend connection failed!')
    } finally {
      setLoginLoading(false)
    }
  }

  async function loadAllTickets() {
    setAdminLoading(true)
    setAdminMessage('')

    try {
      const response = await fetch(`${API}/api/tickets`)
      const data = await response.json()

      if (!response.ok) {
        setAdminMessage(data.error || 'Unable to load tickets.')
        return
      }

      setAllTickets(data)
    } catch {
      setAdminMessage('Backend connection failed!')
    } finally {
      setAdminLoading(false)
    }
  }

  async function handleStatusChange(id: number, status: string) {
    setAdminMessage('')

    try {
      const response = await fetch(`${API}/api/tickets/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })

      const data = await response.json()

      if (!response.ok) {
        setAdminMessage(data.error || 'Unable to update status.')
        return
      }

      setAdminMessage(`Ticket #${id} status updated successfully.`)
      await loadAllTickets()
    } catch {
      setAdminMessage('Backend connection failed!')
    }
  }

  async function logoutAdmin() {
  try {
    await fetch(`${API}/api/admin/logout`, {
      method: 'POST',
      credentials: 'same-origin',
    })
  } catch {
    console.error('Logout request failed.')
  } finally {
    setAdminLoggedIn(false)
    setUsername('')
    setPassword('')
    setAllTickets([])
    setPage('student')
  }
}

  function navigate(nextPage: Page) {
    if (nextPage === 'admin' && adminLoggedIn) {
      setPage('admin')
      loadAllTickets()
      return
    }
    setPage(nextPage)
  }

  return (
    <div className="app">
      
<header className="navbar">
  <h2 className="brand">Campus IT Helpdesk</h2>

  <nav className="nav-links">
    <button
      className={page === 'student' ? 'nav-button active' : 'nav-button'}
      onClick={() => navigate('student')}
    >
      Student Panel
    </button>

    <button
      className={page === 'ask' ? 'nav-button active' : 'nav-button'}
      onClick={() => navigate('ask')}
    >
      Ask AI
    </button>

    <button
      className={page === 'create' ? 'nav-button active' : 'nav-button'}
      onClick={() => navigate('create')}
    >
      Create Ticket
    </button>

    <button
      className={page === 'track' ? 'nav-button active' : 'nav-button'}
      onClick={() => navigate('track')}
    >
      Track Ticket
    </button>

    {adminLoggedIn ? (
      <>
        <button
          className={page === 'admin' ? 'nav-button active' : 'nav-button'}
          onClick={() => navigate('admin')}
        >
          Admin Dashboard
        </button>

        <button
          className="nav-button logout-button"
          onClick={logoutAdmin}
        >
          Logout
        </button>
      </>
    ) : (
      <button
        className={page === 'admin' ? 'nav-button active' : 'nav-button'}
        onClick={() => navigate('admin')}
      >
        Admin Login
      </button>
    )}
  </nav>
</header>


      <main className="container">
        {page === 'student' && (
          <>
            <section className="welcome">
              <h1>Welcome to Campus IT Helpdesk</h1>
              <p>Your one-stop solution for campus technical support.</p>
            </section>

            <section className="dashboard">
              <button className="info-card" onClick={() => navigate('ask')}>
                <h3>AI Assistant</h3>
                <p>Get help with computer, internet, printer and software problems.</p>
                <span>Ask AI →</span>
              </button>

              <button className="info-card" onClick={() => navigate('create')}>
                <h3>Support Tickets</h3>
                <p>Create a new campus IT support request.</p>
                <span>Create Ticket →</span>
              </button>

              <button className="info-card" onClick={() => navigate('track')}>
                <h3>Track Ticket</h3>
                <p>Check the status of your existing support request.</p>
                <span>Track Ticket →</span>
              </button>
            </section>
          </>
        )}

        {(page === 'ask' || page === 'student') && (
          <section className="form-card ask-page">
            <h2>Ask AI Assistant</h2>
            <p>Describe your technical problem and get step-by-step help.</p>

            <form onSubmit={handleSubmit}>
              <label htmlFor="category">Problem Category</label>
              <select id="category" value={category} onChange={e => setCategory(e.target.value)}>
                {categories.map(item => <option key={item}>{item}</option>)}
              </select>

              <label htmlFor="issue">Describe Your Problem</label>
              <textarea
                id="issue"
                value={issue}
                onChange={e => setIssue(e.target.value)}
                placeholder="Describe your technical problem..."
                rows={5}
                maxLength={1000}
                required
              />

              <button type="submit" disabled={aiLoading}>
                {aiLoading ? 'Getting Answer...' : 'Ask AI'}
              </button>
            </form>

            {answer && (
              <div className="ai-answer">
                <h3>AI Assistant Response</h3>
                <ReactMarkdown>{answer}</ReactMarkdown>
              </div>
            )}
          </section>
        )}

        {page === 'create' && (
          <section className="form-card">
            <h2>Create Support Ticket</h2>
            <p>Fill in the details to submit your IT support request.</p>

            <form onSubmit={handleCreateTicket}>
              <label htmlFor="studentName">Student Name</label>
              <input
                id="studentName"
                value={studentName}
                onChange={e => setStudentName(e.target.value)}
                placeholder="Enter your name"
                maxLength={100}
                required
              />

              <label htmlFor="ticketCategory">Problem Category</label>
              <select
                id="ticketCategory"
                value={ticketCategory}
                onChange={e => setTicketCategory(e.target.value)}
              >
                {categories.map(item => <option key={item}>{item}</option>)}
              </select>

              <label htmlFor="ticketDescription">Problem Description</label>
              <textarea
                id="ticketDescription"
                value={ticketDescription}
                onChange={e => setTicketDescription(e.target.value)}
                placeholder="Describe your technical problem..."
                rows={5}
                maxLength={5000}
                required
              />

              <button type="submit" disabled={createLoading}>
                {createLoading ? 'Creating Ticket...' : 'Create Ticket'}
              </button>
            </form>

            {createMessage && (
              <div className="ticket-result">
                <p>{createMessage}</p>
                {createdTicketId !== null && (
                  <strong>Your Ticket ID: {createdTicketId}</strong>
                )}
              </div>
            )}
          </section>
        )}

        {page === 'track' && (
          <section className="form-card">
            <h2>Track Your Support Ticket</h2>
            <p>Enter your Ticket ID to check your request status.</p>

            <form onSubmit={handleTrackTicket}>
              <label htmlFor="ticketId">Ticket ID</label>
              <input
                id="ticketId"
                type="number"
                min="1"
                value={ticketId}
                onChange={e => setTicketId(e.target.value)}
                placeholder="Example: 1"
                required
              />
              <button type="submit" disabled={trackLoading}>
                {trackLoading ? 'Searching...' : 'Track Ticket'}
              </button>
            </form>

            {ticketError && <p className="ticket-error">{ticketError}</p>}

            {ticket && (
              <div className="ticket-result">
                <h3>Ticket Details</h3>
                <p><strong>Ticket ID:</strong> {ticket.ticket_id}</p>
                <p><strong>Student Name:</strong> {ticket.student_name}</p>
                <p><strong>Category:</strong> {ticket.issue_category}</p>
                <p><strong>Description:</strong> {ticket.issue_description}</p>
                <p><strong>Status:</strong> {ticket.status}</p>
                <p><strong>Created At:</strong> {new Date(ticket.created_at).toLocaleString()}</p>
              </div>
            )}
          </section>
        )}

        {page === 'admin' && !adminLoggedIn && (
          <section className="form-card login-card">
            <h2>Admin Login</h2>
            <p>Login to manage campus IT support tickets.</p>

            <form onSubmit={handleAdminLogin}>
              <label htmlFor="username">Username</label>
              <input
                id="username"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="Enter admin username"
                required
              />

              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Enter admin password"
                required
              />

              <button type="submit" disabled={loginLoading}>
                {loginLoading ? 'Logging in...' : 'Login'}
              </button>
            </form>

            {loginError && <p className="ticket-error">{loginError}</p>}
          </section>
        )}

        {page === 'admin' && adminLoggedIn && (
          <section className="admin-section">
            <div className="admin-heading">
              <div>
                <h1>Admin Dashboard</h1>
                <p>View and manage student support tickets.</p>
              </div>
              <button onClick={loadAllTickets} disabled={adminLoading}>
                {adminLoading ? 'Refreshing...' : 'Refresh Tickets'}
              </button>
            </div>

            {adminMessage && <p className="ticket-result">{adminMessage}</p>}

            {adminLoading ? (
              <p>Loading tickets...</p>
            ) : allTickets.length === 0 ? (
              <p className="empty-message">No support tickets found.</p>
            ) : (
              <div className="table-wrapper">
                <table className="ticket-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Student</th>
                      <th>Category</th>
                      <th>Description</th>
                      <th>Status</th>
                      <th>Update Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allTickets.map(item => (
                      <tr key={item.ticket_id}>
                        <td>{item.ticket_id}</td>
                        <td>{item.student_name}</td>
                        <td>{item.issue_category}</td>
                        <td>{item.issue_description}</td>
                        <td><span className="status-label">{item.status}</span></td>
                        <td>
                          <select
                            aria-label={`Update ticket ${item.ticket_id} status`}
                            value={item.status}
                            onChange={e => handleStatusChange(item.ticket_id, e.target.value)}
                          >
                            <option>Open</option>
                            <option>In Progress</option>
                            <option>Resolved</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="footer">
        Campus IT Helpdesk · AI Powered Student Support
      </footer>
    </div>
  )
}

export default App
