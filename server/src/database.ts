import mongoose from "mongoose";

export async function openDatabase(uri: string | undefined) {
  if (!uri) return null;

  const connection = mongoose.createConnection();
  try {
    await connection.openUri(uri, {
      autoIndex: false,
      autoCreate: false,
      bufferCommands: false,
      serverSelectionTimeoutMS: 3000,
    });
    return connection;
  } catch (error) {
    await connection.close();
    throw error;
  }
}

export async function isDatabaseReady(connection: mongoose.Connection | null): Promise<boolean> {
  if (connection?.readyState !== 1 || !connection.db) return false;

  try {
    await connection.db.command({ ping: 1 }, { timeoutMS: 1000 });
    return true;
  } catch {
    return false;
  }
}
