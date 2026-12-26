const Misc = require("../models/miscModel");
const XLSX = require("xlsx");

exports.getMisc = async (req, res) => {
  try {
    const { type } = req.query;
    const pipeline = [];

    if (type) {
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
    const filePath = req.file.path;
    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(sheet);

    const misc = data
      .map((item) => ({
        name: item.name,
        type: item.type,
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
  }
};

exports.updateMisc = async (req, res) => {
  try {
    const { name, type } = req.body;
    const test = await Misc.findByIdAndUpdate(
      req.params.id,
      { name, type },
      { new: true, runValidators: true },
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
