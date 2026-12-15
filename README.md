# Dog Adoption Platform API

A REST API for registering users and dogs, adopting dogs, and managing registered and adopted dogs. Built with Node.js, Express, Mongoose, MongoDB Atlas, bcrypt, and JSON Web Tokens (JWT).

## Prerequisites

- Node.js 20 or later and npm
- A MongoDB Atlas account and cluster
- A running local MongoDB instance for automated tests (MongoDB Compass is optional)

## Installation

Clone your project repository or extract the project archive, then open a terminal in the project directory containing `package.json`.

```bash
npm install
```

Create the environment configuration file from the supplied template.

PowerShell:

```powershell
Copy-Item .env.example .env
```

macOS/Linux:

```bash
cp .env.example .env
```

## MongoDB Atlas configuration

1. Sign in at [MongoDB Atlas](https://cloud.mongodb.com/).
2. Create a project and a cluster (for example, `DogAdoptionCluster`).
3. Under Database Access, create a password-authenticated database user. Grant `readWrite` access to `dog_adoption` rather than administrative privileges.
4. Under Network Access, add the public IP address of the machine running the API.
5. Select the cluster's **Connect → Drivers → Node.js** option and copy the connection string.
6. Replace the username and password placeholders with your database credentials. Percent-encode reserved URI characters in the credentials if necessary.
7. Configure `.env` as shown below. MongoDB creates the application database and collections as needed when data is written.

## Environment variables

```dotenv
MONGODB_URI=mongodb+srv://USERNAME:PASSWORD@YOUR_ACTUAL_CLUSTER_HOSTNAME/?retryWrites=true&w=majority&authSource=admin
DB_NAME=dog_adoption
PORT=3000
JWT_SECRET=replace_with_a_long_random_secret
TEST_MONGODB_URI=mongodb://127.0.0.1:27017/
```

Replace all placeholders before starting the API. Use the exact hostname provided by Atlas; the example is not a working connection string.

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | Application MongoDB connection string |
| `DB_NAME` | Application database name |
| `PORT` | HTTP server port (default: 3000) |
| `JWT_SECRET` | Secret used to sign and verify JWTs; at least 32 characters |
| `TEST_MONGODB_URI` | Separate MongoDB server connection for automated tests |

Generate a strong JWT secret and copy the output into `.env`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Never commit `.env` or share actual credentials. Changing the JWT secret invalidates previously issued tokens.

For local application development instead of Atlas, set `MONGODB_URI=mongodb://127.0.0.1:27017/` and keep `DB_NAME=dog_adoption`.

## Running the API

Development mode (automatic restart with nodemon):

```bash
npm run dev
```

Normal mode:

```bash
npm start
```

Default base URL: `http://localhost:3000`

Expected startup message: `API running`.

Verify the root endpoint in PowerShell:

```powershell
Invoke-RestMethod -Uri "http://localhost:3000/" -Method Get
```

Expected response:

```json
{
  "message": "Welcome to the Dog Adoption Platform API",
  "version": "1.0.0",
  "status": "running"
}
```

## API reference

Send JSON request bodies with `Content-Type: application/json`. All dog endpoints require `Authorization: Bearer TOKEN`. Obtain a token by logging in; tokens expire after 24 hours (86,400 seconds).

| Method | Endpoint | Authentication | Body or query parameters | Success |
|---|---|---|---|---|
| GET | `/` | No | None | 200 |
| POST | `/api/auth/register` | No | `username`, `password` | 201 |
| POST | `/api/auth/login` | No | `username`, `password` | 200 |
| POST | `/api/dogs` | Yes | `name`, `description` | 201 |
| PATCH | `/api/dogs/:id/adopt` | Yes | `thankYouMessage` | 200 |
| DELETE | `/api/dogs/:id` | Yes | None | 204 |
| GET | `/api/dogs/registered` | Yes | `status`, `page`, `limit` | 200 |
| GET | `/api/dogs/adopted` | Yes | `page`, `limit` | 200 |

### Validation and business rules

- Usernames contain 3–50 letters, digits, or underscores and are normalized to lowercase. Passwords must contain at least 8 characters and at most 72 bytes; they are hashed using bcrypt.
- Dog names and descriptions must be nonempty, with maximum lengths of 100 and 1,000 characters respectively.
- Adoption requires a valid dog ID and a nonempty thank-you message of at most 1,000 characters.
- Users cannot adopt their own dogs or dogs that have already been adopted.
- Only the owner may remove a dog, and only while it is available.
- Registered dogs can be filtered by `available` or `adopted`; omitting `status` returns both.
- Pagination defaults to `page=1` and `limit=10`. The maximum page is 100,000 and maximum limit is 100. List responses contain `dogs`, `page`, `limit`, `total`, and `totalPages`.

## Manual API testing (PowerShell)

Keep the API running in one terminal and execute the following commands in another. Use fresh usernames if repeating the workflow.

```powershell
$base = 'http://localhost:3000'
$owner = @{username='demo_owner'; password='DemoOwner123!'} | ConvertTo-Json
$adopter = @{username='demo_adopter'; password='DemoAdopter123!'} | ConvertTo-Json

Invoke-RestMethod "$base/api/auth/register" -Method Post -ContentType 'application/json' -Body $owner
Invoke-RestMethod "$base/api/auth/register" -Method Post -ContentType 'application/json' -Body $adopter

$ownerLogin = Invoke-RestMethod "$base/api/auth/login" -Method Post -ContentType 'application/json' -Body $owner
$adopterLogin = Invoke-RestMethod "$base/api/auth/login" -Method Post -ContentType 'application/json' -Body $adopter
$ownerHeaders = @{Authorization="Bearer $($ownerLogin.token)"}
$adopterHeaders = @{Authorization="Bearer $($adopterLogin.token)"}

$dog = Invoke-RestMethod "$base/api/dogs" -Method Post -Headers $ownerHeaders -ContentType 'application/json' -Body '{"name":"Buddy","description":"Friendly dog"}'
$id = $dog._id

Invoke-RestMethod "$base/api/dogs/registered?status=available&page=1&limit=10" -Headers $ownerHeaders

Invoke-RestMethod "$base/api/dogs/$id/adopt" -Method Patch -Headers $adopterHeaders -ContentType 'application/json' -Body '{"thankYouMessage":"Thank you for Buddy!"}'

Invoke-RestMethod "$base/api/dogs/adopted?page=1&limit=10" -Headers $adopterHeaders
Invoke-RestMethod "$base/api/dogs/registered?status=adopted" -Headers $ownerHeaders

$anotherDog = Invoke-RestMethod "$base/api/dogs" -Method Post -Headers $ownerHeaders -ContentType 'application/json' -Body '{"name":"Max","description":"Playful dog"}'
Invoke-RestMethod "$base/api/dogs/$($anotherDog._id)" -Method Delete -Headers $ownerHeaders
```

To verify cloud persistence, open Atlas Data Explorer, select your cluster, and inspect the `dog_adoption` database. The `users` and `dogs` collections should contain the corresponding records. User passwords should be stored as hashes, not plaintext.

## Automated tests

Start your local MongoDB service and confirm `TEST_MONGODB_URI` points to the test server. Run:

```bash
npm test
```

The test script in `package.json` should be:

```json
"test": "mocha \"tests/**/*.test.js\" --timeout 30000"
```

The Mocha, Chai, and Supertest suite creates a randomly named temporary database on the test server and drops it during cleanup. It does not use the application database name or application URI. Use a dedicated test server or appropriately isolated test credentials with permission to create and drop test databases.

The suite covers password hashing and token expiration, duplicate accounts and invalid login, missing and expired tokens, dog registration and validation, filtering and pagination, ownership restrictions, concurrent adoption, adopted-dog listing, and deletion.

Expected result: `8 passing`. All eight tests passed in the verified development environment after Atlas integration.

## HTTP status codes

| Code | Meaning |
|---|---|
| 200 | Successful request |
| 201 | Resource created |
| 204 | Resource deleted; no response body |
| 400 | Invalid input or pagination |
| 401 | Missing, invalid, or expired authentication; invalid login |
| 403 | Forbidden operation |
| 404 | Resource or route not found |
| 409 | Duplicate username or adoption/deletion conflict |
| 413 | Request payload too large |
| 429 | Rate limit exceeded |
| 500 | Unexpected server error |

## Project structure

```text
DogAdoptionPlatform/
├── app.js
├── db.js
├── controllers/
│   ├── authController.js
│   └── dogController.js
├── middlewares/
│   ├── auth.js
│   └── errors.js
├── models/
│   ├── User.js
│   └── Dog.js
├── routes/
│   ├── authRoutes.js
│   └── dogRoutes.js
├── tests/
│   └── api.test.js
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

Routes dispatch requests to controllers; controllers implement business rules and use Mongoose models; middleware handles authentication and errors. Conditional atomic database operations prevent conflicting adoptions and unauthorized deletion. CORS is enabled for development; restrict allowed origins for production.

## Troubleshooting

### Verify Atlas connectivity independently

```bash
node -e "require('dotenv').config(); require('mongoose').connect(process.env.MONGODB_URI, {dbName: process.env.DB_NAME}).then(async () => {console.log('MongoDB Atlas connected successfully'); await require('mongoose').disconnect()}).catch(e => console.error(e.name + ': ' + e.message))"
```

### `MongoParseError`

Check the URI syntax, replace all placeholders, and encode reserved credential characters.

### `querySrv ECONNREFUSED`

Verify the exact Atlas hostname and test SRV resolution with `nslookup -type=SRV _mongodb._tcp.YOUR_ACTUAL_CLUSTER_HOSTNAME`. If Node.js fails despite a successful lookup, test a different DNS resolver:

```bash
node -e "require('dns').setServers(['8.8.8.8','8.8.4.4']); require('dotenv').config(); require('mongoose').connect(process.env.MONGODB_URI, {dbName: process.env.DB_NAME}).then(async () => {console.log('MongoDB Atlas connected successfully'); await require('mongoose').disconnect()}).catch(e => console.error(e.name + ': ' + e.message))"
```

If this succeeds, investigate the system DNS configuration. On Windows, Google DNS (`8.8.8.8`, `8.8.4.4`) can be configured on the active network adapter if permitted; run `ipconfig /flushdns` and restart the terminal. Avoid hardcoding a DNS provider into portable application code.

### `bad auth: authentication failed`

Verify the Atlas database username, password, project, and authentication database (`admin`). Atlas account credentials are not database credentials. Reset the database password if necessary, update `.env`, and retry.

### Connection timeout

Verify Atlas Network Access, cluster availability, and outbound connectivity to MongoDB.

### `Configure a strong JWT secret`

Set a non-placeholder JWT secret of at least 32 characters.

### Mocha cannot find test files

Verify the `tests/` directory exists and the test script uses `tests/**/*.test.js`.

## Repository security

Before publishing, ensure `.env` and `node_modules/` are ignored, `.env.example` contains placeholders only, and no credentials appear in Git history. Use least-privilege Atlas credentials, restrict network access, and rotate any exposed secrets. Do not publish database passwords or JWT secrets in screenshots or documentation.
