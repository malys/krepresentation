// Draws test/realm.json. With KEYCLOAK_URL, reads it from a real Keycloak which imported this file.
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const http = require('http')
const os = require('os')
const path = require('path')
const { execFile } = require('child_process')

const run = (args, env) => new Promise(resolve => execFile(process.execPath, [path.join(__dirname, '../bin/krepresentation.js'), ...args],
    { env: { ...process.env, KEYCLOAK_PASSWORD: '', ...env } }, (error, stdout, stderr) => resolve({ code: error ? error.code : 0, stdout, stderr })))

/** The few answers of Keycloak that are used, under `prefix`. */
const fake = async (t, prefix) => {
    const realm = JSON.parse(fs.readFileSync(path.join(__dirname, 'realm.json')))
    realm.clients.forEach(c => { c.id = c.clientId })
    const server = http.createServer((request, response) => {
        let body = ''
        request.on('data', d => { body += d })
        request.on('end', () => {
            const url = request.url.split('?')[0], admin = `${prefix}/admin/realms/shop`
            const answer = (value, status = 200) => response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(value))
            if (url === `${prefix}/realms/master`) return answer({})
            if (url.endsWith('/token')) return new URLSearchParams(body).get('password') === 'good &1' ? answer({ access_token: 'token' }) : answer({ error: 'invalid_grant' }, 401)
            if (request.headers.authorization !== 'Bearer token') return answer({}, 404)
            if (url === `${admin}/partial-export`) return answer(realm)
            const id = url.split('/').slice(-2)[0]
            if (url === `${admin}/clients/${id}/service-account-user`) return answer({ id })
            if (url === `${admin}/users/${id}/role-mappings`) return answer(id === 'batch' ? { clientMappings: { orders: { mappings: [{ name: 'refund' }] } } } : {})
            answer({}, 404)
        })
    })
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
    t.after(() => server.close())
    return `http://127.0.0.1:${server.address().port}`
}

const check = (puml) => {
    const uid = (label, after = '') => {
        const found = puml.slice(puml.indexOf(after)).match(new RegExp(`class "${label}" as (\\w+)`))
        assert.ok(found, `${label} in ${puml}`)
        return found[1]
    }
    const has = (line) => assert.ok(puml.split('\n').includes(line), `${line} in ${puml}`)
    const orders = uid('orders'), hr = uid('hr.app')
    const admins = [...puml.matchAll(/class "admin" as (\w+)/g)].map(m => m[1])
    assert.strictEqual(new Set(admins).size, 2, 'the roles "admin" of two clients are not the same')
    const adminOf = (client) => admins.find(a => puml.includes(`${client} *-- ${a}\n`)) || assert.fail(`no admin of ${client}`)
    has(`${uid('staff')} ..> ${uid('read')} : includes`)
    has(`${uid('staff')} ..> ${adminOf(hr)} : includes`)
    has(`${uid('Support')} ..> ${uid('staff')}`)
    has(`${uid('Support')} <|-- ${uid('Lead')}`)
    has(`${uid('Lead')} ..> ${adminOf(orders)}`)
    has('orders.refund') // role of the service account "batch"
}

for (const prefix of ['', '/auth']) {
    test(`draws a realm served under "${prefix}/"`, async (t) => {
        const url = await fake(t, prefix)
        const { code, stdout, stderr } = await run(['-u', 'admin', '-s', url, '-r', 'shop', '-o'], { KEYCLOAK_PASSWORD: 'good &1' })
        assert.strictEqual(code, 0, stderr)
        check(stdout)
    })
}

test('filter, and errors', async (t) => {
    const url = await fake(t, ''), args = ['-u', 'admin', '-s', url, '-r', 'shop', '-o']
    const filtered = await run([...args, '-f', 'orders|staff'], { KEYCLOAK_PASSWORD: 'good &1' })
    assert.ok(filtered.stdout.includes('"orders"') && !filtered.stdout.includes('hr.app'), filtered.stdout)
    const refused = await run([...args, '-p', 'bad'])
    assert.deepStrictEqual([refused.code, /401/.test(refused.stderr)], [1, true])
    const none = await run(args)
    assert.deepStrictEqual([none.code, /KEYCLOAK_PASSWORD/.test(none.stderr)], [1, true])
})

test('a real Keycloak, and images', { skip: !process.env.KEYCLOAK_URL }, async () => {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'realm-')), files = ['puml', 'svg', 'png'].map(e => path.join(out, `shop.${e}`))
    const { code, stderr } = await run(['-u', 'admin', '-s', process.env.KEYCLOAK_URL, '-r', 'shop', ...files.flatMap(f => ['-o', f])], { KEYCLOAK_PASSWORD: 'admin' })
    assert.strictEqual(code, 0, stderr)
    check(fs.readFileSync(files[0], 'utf8'))
    const svg = fs.readFileSync(files[1], 'utf8')
    assert.ok(svg.includes('<svg') && svg.includes('hr.app') && !/syntax error/i.test(svg), svg.slice(0, 500))
    assert.strictEqual(fs.readFileSync(files[2]).toString('latin1', 1, 4), 'PNG')
})
