export type PaymentRequest = {
  agentId: string;
  recipient: string;
  amount: string;
  asset?: string;
  purpose: string;
  idempotencyKey?: string;
};

export class AgePay {
  constructor(private readonly options: { baseUrl: string; apiKey?: string }) {}

  private headers(): HeadersInit {
    return {
      "content-type": "application/json",
      ...(this.options.apiKey ? { "x-agepay-token": this.options.apiKey } : {}),
    };
  }

  readonly agents = {
    get: async (agentId: string) => {
      const response = await fetch(new URL(`/api/agents/${agentId}/card`, this.options.baseUrl));
      if (!response.ok) throw new Error(await response.text());
      return response.json() as Promise<Record<string, unknown>>;
    },
  };

  readonly payments = {
    request: async (input: PaymentRequest) => {
      const response = await fetch(new URL("/api/payments/request", this.options.baseUrl), {
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify(input),
      });
      return response.json() as Promise<Record<string, unknown>>;
    },
  };
}
