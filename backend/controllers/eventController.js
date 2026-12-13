const { db, saveDb } = require('../connect/database')

const sseClients = new Set()

function listEvents() {
  return db.events.slice(-20)
}

function subscribeStream(req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
    'Access-Control-Allow-Origin': '*',
  })
  if (typeof res.flushHeaders === 'function') res.flushHeaders()
  res.write(': connected\n\n')
  sseClients.add(res)

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n')
    } catch {
      clearInterval(heartbeat)
      sseClients.delete(res)
    }
  }, 25000)
  if (heartbeat.unref) heartbeat.unref()

  req.on('close', () => {
    clearInterval(heartbeat)
    sseClients.delete(res)
  })
}

function publish(type, payload) {
  const event = {
    id: `EV-${Date.now()}`,
    type,
    payload,
    createdAt: new Date().toISOString(),
  }
  db.events.push(event)
  saveDb()

  const frame = `data: ${JSON.stringify(event)}\n\n`
  for (const client of sseClients) {
    try {
      client.write(frame)
    } catch {
      sseClients.delete(client)
    }
  }
}

module.exports = {
  listEvents,
  publish,
  subscribeStream,
}
