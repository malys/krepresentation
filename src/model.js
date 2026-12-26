/** Prepares an export for the templates: filter, identifiers, and links between groups and roles. */
const debug = require('debug')('rkeycloak')

// Same lists as in the templates: these objects are not drawn
const HIDDEN_ROLES = ['offline_access', 'uma_authorization', 'realm-management']
const HIDDEN_CLIENTS = ['broker', 'offline_access', 'uma_authorization', 'realm-management', 'account']

const filter = (data, regex) => {
    const keep = (name) => {
        const result = new RegExp(regex, 'i').test(name)
        if (!result) debug('remove', name)
        return result
    }
    data.roles.realm = data.roles.realm.filter(r => keep(r.name))
    data.roles.client = Object.fromEntries(Object.entries(data.roles.client).filter(([client]) => keep(client)))
    data.clients = data.clients.filter(c => keep(c.clientId))
}

/**
 * Adds to the source:
 * - `uid` on clients and roles: two clients can have a role with the same name;
 * - `groupList`: { uid, name, parent } of each group linked to a drawn role;
 * - `links`: { from, to, label } between groups and roles, and from composite roles to the roles they contain.
 */
const prepare = (source, regex) => {
    source.clients = source.clients || []
    source.roles = { realm: [], client: {}, ...source.roles }
    if (regex) filter(source, regex)

    source.clients.forEach((c, i) => { c.uid = `client_${i + 1}` })
    const uids = new Map()
    const key = (client, role) => JSON.stringify([client, role])
    const add = (client, role) => {
        role.uid = `role_${uids.size + 1}`
        uids.set(key(client, role.name), role.uid)
    }
    source.roles.realm.filter(r => !HIDDEN_ROLES.includes(r.name)).forEach(r => add('', r))
    Object.entries(source.roles.client).forEach(([client, roles]) => {
        const owner = source.clients.find(c => c.clientId === client)
        if (!owner || HIDDEN_CLIENTS.includes(client)) return delete source.roles.client[client]
        roles.forEach(r => {
            add(client, r)
            r.owner = owner.uid
        })
    })

    source.links = []
    const find = (realmRoles, clientRoles) => [
        ...(realmRoles || []).map(r => key('', r)),
        ...Object.entries(clientRoles || {}).flatMap(([client, roles]) => roles.map(r => key(client, r)))
    ].map(k => uids.get(k)).filter(Boolean)

    const roles = [...source.roles.realm, ...Object.values(source.roles.client).flat()].filter(r => r.uid && r.composites)
    roles.forEach(r => find(r.composites.realm, r.composites.client).forEach(to => source.links.push({ from: r.uid, to, label: 'includes' })))

    // A subgroup has the roles of its parents
    source.groupList = []
    const visit = (groups, parent) => (groups || []).forEach(g => {
        const own = find(g.realmRoles, g.clientRoles)
        let uid = parent
        if (own.length || parent) {
            uid = `group_${source.groupList.length + 1}`
            source.groupList.push({ uid, name: g.name, parent })
            own.forEach(to => source.links.push({ from: uid, to }))
        }
        visit(g.subGroups, uid)
    })
    visit(source.groups)
    return source
}

module.exports = { prepare }
