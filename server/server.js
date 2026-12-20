
const __dirname = path.dirname(fileURLToPath(import.meta.url));

/* ---------------- Express ---------------- */

const app = express();

const server = http.createServer(app);

const CLIENT_URL =
  process.env.CLIENT_URL || 'http://localhost:5173';

app.use(cors({
  origin: CLIENT_URL,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));

app.use(express.json());

const io = new Server(server, {
  cors: {
    origin: CLIENT_URL,
    credentials: true
  },
  transports: ['websocket']
});

app.set('io', io);

export default app;
