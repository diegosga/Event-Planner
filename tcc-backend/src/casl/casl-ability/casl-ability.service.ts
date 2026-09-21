import { Injectable, Scope } from '@nestjs/common';
import { createPrismaAbility, Subjects } from '@casl/prisma';
import { ItemEstoque,Documento,HistoricoEvento, Evento,
    ItemEvento,Organizacao, Pagamento,
    ParticipanteEvento, Tarefa, Cronograma,Servico, PapelUsuario,UsuarioOrganizacao
} from '@prisma/client';
import { Ability, Abilities, AbilityBuilder } from '@casl/ability';
import { Usuario } from '@prisma/client';
export type Acoes = 'manage'|'create' |'read'| 'update'| 'delete';

export type Recurso = Subjects<{ 
    ItemEstoque: ItemEstoque,
    Documento: Documento,
    HistoricoEvento: HistoricoEvento,
    Evento: Evento,
    ItemEvento: ItemEvento,
    Organizacao: Organizacao,
    Pagamento: Pagamento,
    ParticipanteEvento: ParticipanteEvento,
    Tarefa: Tarefa,
    Cronograma: Cronograma,
    Servico: Servico
}>;

export type AppAbility = Ability<[Acoes, Recurso]>;

export type DefinePermissions = (
    user:Usuario,
    builder: AbilityBuilder<AppAbility>
)=>void;
//abac, olha pra recursos, os papeis de usuario e contexto, os atributos de cada
const permissoesMap:Record<PapelUsuario, DefinePermissions>={
    ADMINISTRADOR(user,{can}){
        can('manage','Organizacao');
        
        can('create', 'Evento');
        can('read', 'Evento');
        can('update', 'Evento');
        
        can('manage', 'ItemEstoque');
        can('manage', 'Servico');
        can('manage', 'ItemEvento');
        can('manage', 'Cronograma');
        can('manage', 'Tarefa');
        
        can('read', 'HistoricoEvento');
        can('read', 'Documento');
        can('create', 'Documento');
        can('delete', 'Documento');
        can('create', 'Pagamento');
        can('read', 'Pagamento');
        can('update', 'Pagamento');
        can('read', 'ParticipanteEvento');
        can('create', 'ParticipanteEvento');
        can('update', 'ParticipanteEvento');
    },
     ORGANIZADOR(user, { can }) {
    can('read', 'Organizacao');
    can('read', 'Evento');
    can('update', 'Evento');

    can('manage', 'ParticipanteEvento');

    can('manage', 'Cronograma');

    can('manage', 'Tarefa');

    can('read', 'HistoricoEvento');
    can('create', 'HistoricoEvento');
    can('manage', 'Documento');

    can('read', 'ItemEstoque');
    can('read', 'Servico');
    can('read', 'ItemEvento');

    can('read', 'Pagamento');
    can('create', 'Pagamento');


  },CLIENTE(user, { can }) {
    can('create', 'Evento');
    can('read', 'Evento');
    can('update', 'Evento');

    can('manage', 'ItemEvento');


    can('read', 'Servico');
    can('read', 'ItemEstoque');

    can('read', 'Cronograma');
     can('read', 'Tarefa');
    can('update', 'Tarefa');
    can('read', 'HistoricoEvento');

    can('read', 'Documento');
    can('update', 'Documento');
    can('create', 'Pagamento');
    can('read', 'Pagamento');
    can('update',"Pagamento")
  },

  FORNECEDOR(user, { can }) {
    can('read', 'Organizacao');
    can('read', 'Evento');
    can('update', 'Evento');
    can('read', 'ParticipanteEvento');

    can('manage', 'Servico');


    can('manage', 'ItemEstoque');

    can('read', 'ItemEvento');
    can('create', 'Documento');
    can('read', 'Documento');
    can('delete', 'Documento');
    can('read', 'Cronograma');
    can('read', 'Tarefa');
    can('update', 'Tarefa');
    can('read', 'HistoricoEvento');
    can('create', 'Pagamento');
    can('read', 'Pagamento');
  },

  TECNICO(user, { can }) {
    
    can('read', 'Evento');
    can('update', 'Evento');
    can('read', 'Cronograma');
    can('read', 'Tarefa');
    can('update', 'Tarefa');
    can('read', 'HistoricoEvento');
    can('update', 'HistoricoEvento');
    can('read', 'ItemEvento');
    can('create', 'Pagamento');
    can('read', 'Pagamento');
}
};
@Injectable({scope : Scope.REQUEST})
export class CaslAbilityService {

    ability!: AppAbility;
    usuario!: Usuario;
    createForUser(user:Usuario){
        const builder = new AbilityBuilder<AppAbility>(createPrismaAbility);
        permissoesMap[user.papel](user,builder);
        this.ability = builder.build();
        this.usuario = user;
        return this.ability;
}
}
