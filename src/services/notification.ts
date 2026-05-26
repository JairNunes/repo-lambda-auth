import { SNSClient, PublishCommand } from "@aws-sdk/client-sns";
import { NotifyEvent } from "../types";

const statusLabels: Record<string, string> = {
  Received: "Recebida",
  InDiagnosis: "Em Diagnóstico",
  AwaitingApproval: "Aguardando Aprovação",
  InExecution: "Em Execução",
  Finalized: "Finalizada",
  Delivered: "Entregue",
};

export function buildMessage(event: NotifyEvent): { subject: string; body: string } {
  const prev = statusLabels[event.previousStatus] ?? event.previousStatus;
  const next = statusLabels[event.newStatus] ?? event.newStatus;
  return {
    subject: `Oficina Mecânica — OS ${event.serviceOrderId.slice(0, 8)} atualizada`,
    body: `Olá ${event.customerName},

Seu veículo placa ${event.vehiclePlate} teve a ordem de serviço atualizada.

Status anterior: ${prev}
Novo status: ${next}

Acompanhe pelo nosso portal: https://oficina-mecanica.app/orders/${event.serviceOrderId}

Atenciosamente,
Equipe Oficina Mecânica`,
  };
}

export async function publishNotification(
  event: NotifyEvent,
  topicArn: string,
  region: string,
): Promise<string | undefined> {
  if (!topicArn) {
    throw new Error("SNS_TOPIC_ARN not configured");
  }
  const client = new SNSClient({ region });
  const { subject, body } = buildMessage(event);
  const command = new PublishCommand({
    TopicArn: topicArn,
    Subject: subject,
    Message: body,
    MessageAttributes: {
      customerId: { DataType: "String", StringValue: event.customerId },
      serviceOrderId: { DataType: "String", StringValue: event.serviceOrderId },
      newStatus: { DataType: "String", StringValue: event.newStatus },
    },
  });
  const response = await client.send(command);
  return response.MessageId;
}
