function getTools() {
  return [
    {
      name: "get_revenue_data",
      description:
        "Get cumulative revenue records with DateIs (execution date) and CumAmount (cumulative amount)",
      endpoint: process.env.REVENUE_API_URL || "https://consims.com/api/get-data-test",
      method: "GET",
      sample_response: {
        DateIs: "2026-03-01",
        CumAmount: 1200000,
      },
    },
  ];
}

module.exports = { getTools };
