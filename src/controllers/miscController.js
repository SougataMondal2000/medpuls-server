const Misc = require("../models/miscModel");
const { readSheet } = require("read-excel-file/node");
const fs = require("fs/promises");

exports.getMisc = async (req, res) => {
  try {
    const { type } = req.query;
    const pipeline = [];

    if (typeof type === "string" && type) {
      pipeline.push({ $match: { type } });
    }

    const tests = await Misc.aggregate(pipeline);
    res.status(200).json(tests);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getMiscById = async (req, res) => {
  try {
    const test = await Misc.findById(req.params.id);
    if (!test) return res.status(404).json({ message: "Misc not found" });
    res.status(200).json(test);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getCombinedData = async (req, res) => {
  try {
    const miscItems = await Misc.find({}, "name type");
    const miscData = miscItems.reduce((acc, item) => {
      if (!acc[item.type]) {
        acc[item.type] = [];
      }
      acc[item.type].push(item.name);
      return acc;
    }, {});

    res.json({ miscData });
  } catch (error) {
    res.status(500).json({ error: "Internal Server Error" });
  }
};

exports.createMisc = async (req, res) => {
  try {
    const { name, type } = req.body;
    const test = new Misc({ name, type });
    await test.save();
    res.status(201).json(test);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

exports.bulkAddMisc = async (req, res) => {
  try {
    const data = req.body;

    if (!Array.isArray(data)) {
      return res.status(400).json({
        message: "Invalid data format. Expected an array of objects.",
      });
    }

    const tests = await Misc.insertMany(data, { ordered: true });
    res.status(201).json(tests);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

exports.bulkAddMiscExcel = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "Please upload a .xlsx file" });
    }

    let rows;
    try {
      rows = await readSheet(req.file.path); // first sheet only
    } catch (error) {
      return res.status(400).json({ message: "Could not read the .xlsx file" });
    }

    const [header = [], ...body] = rows;
    const nameColumn = header.indexOf("name");
    const typeColumn = header.indexOf("type");

    const misc = body
      .map((row) => ({
        name: row[nameColumn],
        type: row[typeColumn],
      }))
      .filter((item) => item.name);

    if (misc.length > 0) {
      await Misc.insertMany(misc);
      res.status(201).json({
        message: `${misc.length} data added successfully.`,
      });
    } else {
      res.status(400).json({ message: "No valid data found in the file." });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  } finally {
    if (req.file) await fs.unlink(req.file.path).catch(() => {});
  }
};

exports.updateMisc = async (req, res) => {
  try {
    const { name, type } = req.body;
    const test = await Misc.findByIdAndUpdate(
      req.params.id,
      { name, type },
      { returnDocument: "after", runValidators: true },
    );

    if (!test) return res.status(404).json({ message: "Misc not found" });
    res.status(200).json(test);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

exports.deleteMisc = async (req, res) => {
  try {
    const test = await Misc.findByIdAndDelete(req.params.id);
    if (!test) return res.status(404).json({ message: "Misc not found" });
    res.status(200).json({ message: "Misc deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
