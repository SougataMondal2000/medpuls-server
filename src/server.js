require("./config/nodeCompat");
const app = require("./app");
const connectDB = require("./config/db");
const { PORT } = require("./config/env");

connectDB()
  .then(() => {
    console.log("App connected to database.");
    app.listen(PORT, () => {
      console.log(`App is listening to port: ${PORT}`);
    });
  })
  .catch((error) => {
    console.log(error);
  });
