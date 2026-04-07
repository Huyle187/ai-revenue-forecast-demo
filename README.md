
# AI Agent Revenue Forecast Demo

## 🎯 Mục tiêu

Hệ thống AI Agent có khả năng:

- Nhận yêu cầu dạng text từ người dùng
- AI lựa chọn tool phù hợp để gọi API
- Code xử lý dữ liệu doanh thu
- AI trả kết quả cuối cùng dưới dạng JSON: table + insights
- Hỗ trợ chạy định kỳ bằng cron job
- Lưu kết quả vào file JSON + SQLite
- (Tùy chọn) Tích hợp gửi kết quả qua phần mềm thứ 3 (ví dụ: Telegram)
  - Hiện tại chưa triển khai
  - Có thể phát triển trong tương lai nếu cần

---

## 🧠 Kiến trúc

- **Code xử lý:**
  - Gọi API
  - Chuẩn hóa dữ liệu
  - Sắp xếp dữ liệu
  - Chuyển đổi dữ liệu lũy kế → doanh thu theo kỳ

- **AI xử lý:**
  - Chọn tool (API phù hợp)
  - Phân tích dữ liệu
  - Trả kết quả gồm:
    - bảng (table)
    - nhận xét (insights)

---

## 🚀 Chạy project

```bash
npm install
npm start
UI: http://localhost:3000

## .env quan trong

- `REVENUE_API_URL=https://consims.com/api/get-data-test`
- `CRON_QUERY=...`
- `AI_PROVIDER=openai|gemini`
- `GEMINI_API_KEY=...` (neu dung gemini)
- `OPENAI_API_KEY=...` (neu dung openai)
- `MOCK_AI=true|false`
- `MOCK_DATA=true|false`
- `TELEGRAM_ENABLED=true|false`
- `TELEGRAM_BOT_TOKEN=...`
- `TELEGRAM_CHAT_ID=...`

### Test voi Gemini that

```env
AI_PROVIDER=gemini
GEMINI_API_KEY=your_real_key
MOCK_AI=false
MOCK_DATA=false
```

### Test khi chua co token AI

```env
MOCK_AI=true
MOCK_DATA=true
```

## API

### POST `/api/agent`

Request:

```json
{
  "query": "tạo bảng phân tích doanh thu bao gồm dự báo cho 3 tháng sau với sai số trong biên độ +-5%"
}
```

Response:

```json
{
  "success": true,
  "table": [
    {
      "ForecastedDate": "YYYY-MM-DD",
      "ForecastedAmount": 123456
    }
  ],
  "insights": ["..."],
  "planner": {
    "tool": "get_revenue_data",
    "reason": "..."
  },
  "meta": {
    "source_rows": 10,
    "forecast_rows": 3,
    "average_growth": 45678
  }
}
```

### POST `/api/run`

Chay full job: agent + save DB/file + telegram (neu bat)

### GET `/api/analysis`

Lay lich su ket qua da luu

### GET `/api/analysis/:id`

Lay chi tiet 1 ban ghi

## Cron

- Moi 5 phut: `*/5 * * * *`
- Dung prompt `CRON_QUERY`

## File chinh

- `config/tools.js`
- `services/toolSelector.js`
- `services/revenueAgent.js`
- `services/revenueAiAnalysis.js`
- `services/forecast.js`
- `services/runForecastJob.js`
- `services/notify.js`
- `routes/analysisRoutes.js`
- `public/index.html`
