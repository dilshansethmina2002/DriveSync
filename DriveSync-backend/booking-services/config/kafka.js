import { Kafka } from 'kafkajs';

const isKafkaDisabled = () => {
  if (process.env.ENABLE_KAFKA === 'false') return true;
  if (process.env.NODE_ENV === 'production' && process.env.ENABLE_KAFKA !== 'true') return true;
  return !process.env.KAFKA_BROKER && process.env.ENABLE_KAFKA !== 'true';
};

let kafkaReady = false;
let realProducer = null;
let realConsumer = null;

if (!isKafkaDisabled()) {
  const brokers = (process.env.KAFKA_BROKER || 'localhost:9092')
    .split(',')
    .map((b) => b.trim())
    .filter(Boolean);

  const kafkaConfig = {
    clientId: 'drivesync-booking-service',
    brokers,
    connectionTimeout: 3000,
    retry: { retries: 2 },
  };

  if (process.env.KAFKA_SSL === 'true') {
    kafkaConfig.ssl = true;
  }
  if (process.env.KAFKA_USERNAME && process.env.KAFKA_PASSWORD) {
    kafkaConfig.sasl = {
      mechanism: process.env.KAFKA_SASL_MECHANISM || 'scram-sha-256',
      username: process.env.KAFKA_USERNAME,
      password: process.env.KAFKA_PASSWORD,
    };
  }

  const kafka = new Kafka(kafkaConfig);
  realProducer = kafka.producer();
  realConsumer = kafka.consumer({ groupId: 'booking-group' });
}

export const producer = {
  send: async (payload) => {
    if (!realProducer || !kafkaReady) return;
    return realProducer.send(payload);
  },
  connect: async () => {
    if (!realProducer) return;
    return realProducer.connect();
  },
  disconnect: async () => {
    if (!realProducer || !kafkaReady) return;
    return realProducer.disconnect();
  },
};

export const consumer = {
  connect: async () => {
    if (!realConsumer) return;
    return realConsumer.connect();
  },
  subscribe: async (opts) => {
    if (!realConsumer || !kafkaReady) return;
    return realConsumer.subscribe(opts);
  },
  run: async (opts) => {
    if (!realConsumer || !kafkaReady) return;
    return realConsumer.run(opts);
  },
};

export const connectKafka = async () => {
  if (isKafkaDisabled() || !realProducer || !realConsumer) {
    console.log('Booking Service Kafka disabled (running in REST-only mode)');
    kafkaReady = false;
    return false;
  }

  await realProducer.connect();
  await realConsumer.connect();
  kafkaReady = true;
  console.log('Booking Service Kafka connected!');
  return true;
};
