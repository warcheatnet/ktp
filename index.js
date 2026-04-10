require('dotenv').config();

const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  AttachmentBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle
} = require('discord.js');

const { createCanvas, loadImage } = require('canvas');
const fs = require('fs');

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

// ==================
// 🔐 ENV
// ==================
const TOKEN = process.env.TOKEN;
const CHANNEL_ID = process.env.KTP_CHANNEL;

// ==================
// 📂 DATABASE
// ==================
const DB_FILE = './database.json';

function loadDB() {
  if (!fs.existsSync(DB_FILE)) return {};
  return JSON.parse(fs.readFileSync(DB_FILE));
}

function saveDB(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// ==================
// 🎲 NIK RANDOM
// ==================
function generateNIK() {
  return Array.from({ length: 16 }, () => Math.floor(Math.random() * 10)).join('');
}

// ==================
// 🎨 GENERATE KTP
// ==================
async function generateKTP(data, user, nik) {
  const canvas = createCanvas(600, 350);
  const ctx = canvas.getContext('2d');

  const bg = await loadImage('http://digiverseresidence.my.id/ktp.png');
  ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);

  // =========================
  // FOTO (KANAN)
  // =========================
  const avatar = await loadImage(user.displayAvatarURL({ extension: 'png' }));
  ctx.save();
  ctx.beginPath();
  ctx.arc(500, 170, 70, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  ctx.drawImage(avatar, 430, 100, 110, 110);
  ctx.restore();

  // =========================
  // HEADER (CENTER)
  // =========================
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 20px Arial';
  ctx.textAlign = 'center';

  ctx.fillText('DIGIVERSE INSTITUTE', 300, 50);
  ctx.font = 'bold 16px Arial';
  ctx.fillText('KARTU IDENTITAS ANGGOTA', 300, 85);

  // =========================
  // NIK
  // =========================
  ctx.textAlign = 'left';
  ctx.font = 'bold 16px Arial';
  ctx.fillText(`NIK: ${nik}`, 50, 120);

  // =========================
  // DATA (GRID SYSTEM)
  // =========================
  ctx.font = '15px Arial';

  const startXLabel = 50;
  const startXColon = 170;
  const startXValue = 190;

  let y = 150;
  const gap = 28;

  function drawRow(label, value) {
    ctx.fillText(label, startXLabel, y);
    ctx.fillText(':', startXColon, y);
    ctx.fillText(value, startXValue, y);
    y += gap;
  }

  drawRow('Nama', data.nama);
  drawRow('Gender', data.gender);
  drawRow('Domisili', data.domisili);
  drawRow('Hobi', data.hobi);

  // =========================
  // FOOTER
  // =========================
  const tanggal = new Date().toLocaleDateString('id-ID');

  ctx.font = '13px Arial';
  ctx.fillText(`Dibuat: ${tanggal}`, 40, 300);

  return canvas.toBuffer();
}

// ==================
// 🎛️ PANEL KTP
// ==================
async function sendPanel(client) {
  const channel = await client.channels.fetch(CHANNEL_ID);

  const embed = new EmbedBuilder()
    .setColor('#00ff9f')
    .setTitle('🪪 DIGIVERSE KTP SYSTEM')
    .setDescription(`
Silakan buat atau cek identitas kamu:

🆕 Buat KTP → untuk member baru  
🪪 Cek KTP → lihat data kamu  

━━━━━━━━━━━━━━━━━━━━━━
Klik tombol di bawah 🚀
━━━━━━━━━━━━━━━━━━━━━━
`);

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('buat')
      .setLabel('Buat KTP')
      .setStyle(ButtonStyle.Success),

    new ButtonBuilder()
      .setCustomId('cek')
      .setLabel('Cek KTP')
      .setStyle(ButtonStyle.Primary)
  );

  await channel.send({
    embeds: [embed],
    components: [row]
  });

  console.log('✅ Panel KTP terkirim');
}

// ==================
// 🎯 INTERACTION
// ==================
client.on('interactionCreate', async (interaction) => {

  // =========================
  // 🎯 BUTTON HANDLER
  // =========================
  if (interaction.isButton()) {

    const db = loadDB();
    const userId = interaction.user.id;

    // 🆕 BUAT KTP → LANGSUNG MODAL
    if (interaction.customId === 'buat') {

      const modal = new ModalBuilder()
        .setCustomId('ktpModal')
        .setTitle('🪪 Buat KTP Digiverse');

      const nama = new TextInputBuilder()
        .setCustomId('nama')
        .setLabel('Nama Lengkap')
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

      const gender = new TextInputBuilder()
        .setCustomId('gender')
        .setLabel('Gender')
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

      const domisili = new TextInputBuilder()
        .setCustomId('domisili')
        .setLabel('Domisili')
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

      const hobi = new TextInputBuilder()
        .setCustomId('hobi')
        .setLabel('Hobi')
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

      modal.addComponents(
        new ActionRowBuilder().addComponents(nama),
        new ActionRowBuilder().addComponents(gender),
        new ActionRowBuilder().addComponents(domisili),
        new ActionRowBuilder().addComponents(hobi)
      );

      return interaction.showModal(modal); // ✅ HARUS LANGSUNG
    }

    // 🪪 CEK KTP
    if (interaction.customId === 'cek') {

      await interaction.deferReply({ ephemeral: true });

      if (!db[userId]) {
        return interaction.editReply('❌ Kamu belum punya KTP!');
      }

      const userData = db[userId];
      const buffer = await generateKTP(userData, interaction.user, userData.nik);

      return interaction.editReply({
        content: '🪪 Ini KTP kamu:',
        files: [new AttachmentBuilder(buffer, { name: 'ktp.png' })]
      });
    }
  }

  // =========================
  // 🧾 MODAL SUBMIT HANDLER
  // =========================
  if (interaction.isModalSubmit()) {

    if (interaction.customId === 'ktpModal') {

      await interaction.deferReply({ ephemeral: true });

      const db = loadDB();
      const userId = interaction.user.id;

      // 🔁 CEK SUDAH PUNYA
      if (db[userId]) {
        const buffer = await generateKTP(db[userId], interaction.user, db[userId].nik);

        return interaction.editReply({
          content: '⚠️ Kamu sudah punya KTP!',
          files: [new AttachmentBuilder(buffer, { name: 'ktp.png' })]
        });
      }

      // 🆕 AMBIL DATA
      const data = {
        nama: interaction.fields.getTextInputValue('nama'),
        gender: interaction.fields.getTextInputValue('gender'),
        domisili: interaction.fields.getTextInputValue('domisili'),
        hobi: interaction.fields.getTextInputValue('hobi')
      };

      const nik = generateNIK();

      db[userId] = { nik, ...data };
      saveDB(db);

      const buffer = await generateKTP(data, interaction.user, nik);

      return interaction.editReply({
        content: '✅ KTP berhasil dibuat!',
        files: [new AttachmentBuilder(buffer, { name: 'ktp.png' })]
      });
    }
  }

});

// ==================
client.once('clientReady', async () => {
  console.log('✅ RW Assistant Online');
  await sendPanel(client);
});

client.login(process.env.TOKEN);