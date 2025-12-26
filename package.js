{
  "name": "group-selection-app",
  "version": "1.0.0",
  "description": "9人三组实时抽选系统",
  "main": "app.js",
  "scripts": {
    "start": "node app.js",
    "init-db": "node initDB.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "sqlite3": "^5.1.6",
    "body-parser": "^1.20.2",
    "cors": "^2.8.5"
  },
  "engines": {
    "node": ">=16.0.0"
  }
}