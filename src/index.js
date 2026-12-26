/***
 * Generate Keycloak realm representation
 * ex: KEYCLOAK_PASSWORD=xxx node bin/krepresentation.js -u admin -s https://xxx:8443 -r xxx -o test.puml
 * open test.puml with platuml viewer
 */
const debug = require('debug')('rkeycloak')
const argv = require('./params')
const fs = require('fs')
const path = require('path')
const { readRealm } = require('./keycloak')
const { prepare } = require('./model')
const RENDER = require('./render')

const main = async () => {
    const password = argv.p || process.env.KEYCLOAK_PASSWORD
    if (!password) throw new Error('No password: set the environment variable KEYCLOAK_PASSWORD, or use -p')
    if (!fs.existsSync(argv.t)) throw new Error(`Template folder ${argv.t} not exist`)
    // Java and Graphviz are only needed for images
    if ([].concat(argv.o || []).some(o => typeof o === 'string' && path.extname(o) !== '.puml')) RENDER.checkInstall()

    const source = await readRealm({ server: argv.s, realm: argv.r, user: argv.u, password: String(password), skipRoles: argv.k })
    prepare(source, argv.f)
    source.note = !!argv.n
    source.legend = (argv.l == 'true')
    source.skipRoles = argv.k
    debug(JSON.stringify(source))
    RENDER.render(argv, source)
}

main().catch(e => {
    console.error(e.cause ? `${e.message}: ${e.cause.message}` : e.message)
    process.exitCode = 1
})
