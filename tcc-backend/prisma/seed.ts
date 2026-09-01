import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import dayjs from 'dayjs';
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })
const prisma = new PrismaClient({ adapter })

async function seed() {
    await prisma.organizacao.create({
        data: {
            nome: 'Proprietária',
            documento: '123.456.789-00',
            criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss'),
            atualizadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss')
        }
 
});
       
    console.log('Database seeded');
    await prisma.$disconnect();
}

seed().catch(e => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
});