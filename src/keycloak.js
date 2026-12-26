/** Reads the configuration of a realm through the admin REST API. */
const parse = async (response) => {
    const text = await response.text()
    if (!response.ok) throw new Error(`${response.url} answered ${response.status} ${text.slice(0, 300)}`)
    return JSON.parse(text)
}

/** Keycloak dropped the "/auth" prefix in version 17: finds the one this server uses. */
const findBase = async (server) => {
    const root = server.replace(/\/+$/, '')
    for (const base of [root, `${root}/auth`]) {
        const response = await fetch(`${base}/realms/master`)
        if (response.ok) return base
    }
    throw new Error(`No Keycloak found at ${root}, with or without /auth`)
}

/** Returns a function which calls the admin API as this user. */
const connect = async ({ server, user, password }) => {
    const base = await findBase(server)
    const { access_token } = await parse(await fetch(`${base}/realms/master/protocol/openid-connect/token`, {
        method: 'POST',
        body: new URLSearchParams({ grant_type: 'password', client_id: 'admin-cli', username: user, password })
    }))
    return async (method, path) => parse(await fetch(`${base}/admin/realms/${path}`, {
        method, headers: { 'Content-Type': 'application/json', authorization: `Bearer ${access_token}` }
    }))
}

const readRealm = async (options) => {
    const call = await connect(options)
    const realm = encodeURIComponent(options.realm)
    const source = await call('POST', `${realm}/partial-export?exportClients=true&exportGroupsAndRoles=true`)
    if (!options.skipRoles) {
        for (const c of source.clients.filter(c => c.serviceAccountsEnabled)) {
            const account = await call('GET', `${realm}/clients/${c.id}/service-account-user`)
            c.additionalRoles = await call('GET', `${realm}/users/${account.id}/role-mappings`)
        }
    }
    return source
}

module.exports = { readRealm }
