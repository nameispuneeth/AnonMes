const request = require("supertest");
const app = require("../index")

test("test login", async () => {
    const res = await request(app).post("/api/auth/signin").send({
        email: "puneeth0121@gmail.com",
        password: "abcd"
    })
    expect(res.status).toBe(404)
})

test.each([
    ["Existing User", 200, { username: "Puneeth", email: "puneeth0121@gmail.com", password: "abcd" }],
    ["New User", 200, { username: "Tester", email: "tester.test@testing123.com", password: "Test" }],
    ["No Data", 500, {}]
])("%s Test", async (name, expectedStatus, userData) => {
    const res = await request(app).post("/api/auth/signup").send(userData)
    expect(res.status).toBe(expectedStatus)
})