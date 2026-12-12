import request from "supertest";
import { app } from "../../src/app.js";

export function api(): request.Agent {
  return request(app);
}
