import MenuItem from "../models/MenuItem.js";

function serialize(item, { includeCost = false } = {}) {
  const price = Number(item.pricePKR || 0);
  const cost = Number(item.costPricePKR || 0);
  const profit = Math.round((price - cost) * 100) / 100;
  const marginPercent = price > 0 ? Math.round(((price - cost) / price) * 10000) / 100 : 0;
  return {
    id: item._id,
    name: item.name,
    category: item.category,
    pricePKR: price,
    ...(includeCost ? { costPricePKR: cost, profitPKR: profit, marginPercent } : {}),
    description: item.description,
    available: item.available,
    dailyAvailable: item.dailyAvailable,
    isMessItem: item.isMessItem,
    createdAt: item.createdAt,
  };
}

export async function listMenu(req, res) {
  try {
    const { available, category, search } = req.query;
    const q = {};
    if (available === "true") q.available = true;
    if (available === "false") q.available = false;
    if (category && String(category).trim()) q.category = { $regex: String(category).trim(), $options: "i" };
    if (search && String(search).trim()) {
      const s = String(search).trim();
      q.$or = [
        { name: { $regex: s, $options: "i" } },
        { description: { $regex: s, $options: "i" } },
      ];
    }
    const items = await MenuItem.find(q).sort({ category: 1, name: 1 }).lean();
    const includeCost = req.user?.role === "admin";
    res.json({ items: items.map((i) => serialize(i, { includeCost })) });
  } catch (err) {
    console.error("listMenu error:", err);
    res.status(500).json({ message: "Unable to load menu." });
  }
}

function parsePrice(value, field) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return { error: `${field} must be 0 or greater.` };
  return { value: Math.round(n * 100) / 100 };
}

export async function createMenuItem(req, res) {
  try {
    const { name, category, pricePKR, costPricePKR, description, available, dailyAvailable, isMessItem } = req.body;
    if (!name || !String(name).trim()) return res.status(400).json({ message: "Name is required." });
    const price = parsePrice(pricePKR, "Price");
    if (price.error) return res.status(400).json({ message: price.error });
    const cost = parsePrice(costPricePKR ?? 0, "Cost price");
    if (cost.error) return res.status(400).json({ message: cost.error });
    const item = await MenuItem.create({
      name: String(name).trim(),
      category: String(category || "General").trim() || "General",
      pricePKR: price.value,
      costPricePKR: cost.value,
      description: String(description || "").trim(),
      available: available !== false,
      dailyAvailable: dailyAvailable !== false,
      isMessItem: isMessItem === true,
    });
    res.status(201).json({ message: "Menu item created.", item: serialize(item, { includeCost: true }) });
  } catch (err) {
    console.error("createMenuItem error:", err);
    res.status(500).json({ message: "Unable to create menu item." });
  }
}

export async function updateMenuItem(req, res) {
  try {
    const item = await MenuItem.findById(req.params.id);
    if (!item) return res.status(404).json({ message: "Menu item not found." });
    const b = req.body;
    if (b.name !== undefined) {
      if (!String(b.name).trim()) return res.status(400).json({ message: "Name cannot be empty." });
      item.name = String(b.name).trim();
    }
    if (b.category !== undefined) item.category = String(b.category || "General").trim() || "General";
    if (b.pricePKR !== undefined) {
      const price = parsePrice(b.pricePKR, "Price");
      if (price.error) return res.status(400).json({ message: price.error });
      item.pricePKR = price.value;
    }
    if (b.costPricePKR !== undefined) {
      const cost = parsePrice(b.costPricePKR, "Cost price");
      if (cost.error) return res.status(400).json({ message: cost.error });
      item.costPricePKR = cost.value;
    }
    if (b.description !== undefined) item.description = String(b.description || "").trim();
    if (b.available !== undefined) item.available = !!b.available;
    if (b.dailyAvailable !== undefined) item.dailyAvailable = !!b.dailyAvailable;
    if (b.isMessItem !== undefined) item.isMessItem = !!b.isMessItem;
    await item.save();
    res.json({ message: "Menu item updated.", item: serialize(item, { includeCost: true }) });
  } catch (err) {
    console.error("updateMenuItem error:", err);
    res.status(500).json({ message: "Unable to update menu item." });
  }
}

export async function deleteMenuItem(req, res) {
  try {
    const item = await MenuItem.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ message: "Menu item not found." });
    res.json({ message: "Menu item deleted.", id: item._id });
  } catch (err) {
    console.error("deleteMenuItem error:", err);
    res.status(500).json({ message: "Unable to delete menu item." });
  }
}
