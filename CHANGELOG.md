## Changelog

### 0.5.0

* [FEATURE] Display groups, and the roles they give
* [FEATURE] Display the roles contained in composite roles
* [FEATURE] Read the password from `KEYCLOAK_PASSWORD`
* [FIX] Support Keycloak 17 and later, which dropped `/auth`
* [FIX] Roles with the same name in two clients were drawn as one
* [FIX] Clients with a dot in their name were split into packages
* [FIX] `-o file.svg` wrote a PNG
* [FIX] Java is not needed any more to write a `.puml`
* [FIX] Exit with an error code when Keycloak refuses the request
* [FIX] Roles are listed from top to bottom, instead of one very wide line
* Node 18 or later is required; `sync-request` and `simple-oauth2` are not used any more

### 0.4.0

* [FEATURE] Display roles
* [FEATURE] Add legend `-k` to skip roles generation
* [FEATURE] Group service accounts

### 0.3.3

* [FIX] Update plantuml dependency

### 0.3.0

* [FEATURE]Support plantuml export (svg|png)
* [FIX] fix bugs

### 0.2.0

* [FEATURE] Add template override `-t`
* [FEATURE] Add legend `-l`

### 0.1.0

* [FEATURE] Manage roles, realm, client
* [FEATURE] Filter default clients and roles
* [FEATURE] Convert description to notes using `-n` option
* [FEATURE] Add help command
* [FEATURE] Add regexp filter
* [FEATURE] Create a standalone version 
* [FEATURE] Add options to filter default clients and roles