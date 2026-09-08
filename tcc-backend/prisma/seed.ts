import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import dayjs from 'dayjs';
import * as bcrypt from 'bcrypt';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })
const prisma = new PrismaClient({ adapter })

async function seed() {
    const senhaHash = await bcrypt.hash("teste", 10);
    const criadoEm = dayjs().format('DD/MM/YYYY HH:mm:ss');         
    const atualizadoEm = dayjs().format('DD/MM/YYYY HH:mm:ss');
    await prisma.organizacao.create({
        data: {
            id:1,
            nome: 'Proprietária',
            documento: '12.456.789/0001-12',
            contato:"(62) 99999-8888",
            criadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss'),
            atualizadoEm: dayjs().format('DD/MM/YYYY HH:mm:ss')
        }
 
});
await prisma.usuario.create(
   { data:{
        id: 1,
        nome:"Admin",
        senhaHash: senhaHash,
        papel: "ADMINISTRADOR",
        documento: "123.456.789-10",
        contato: "(62) 99999-8888",
        email: "admin@teste.com",
        criadoEm: criadoEm,
        atualizadoEm:atualizadoEm
    }}
);
await prisma.usuarioOrganizacao.create({
    data:{
    usuarioId:1,
    organizacaoId:1,
    status:"ATIVO",    
    cadastradoEm:criadoEm
}
})

;
       
    console.log('Database seeded');
    await prisma.$disconnect();
}

seed().catch(e => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
});